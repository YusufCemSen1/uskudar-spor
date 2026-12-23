// Haberlerin veritabanı katmanı.
//
// Firestore'da tek belge en fazla 1 MB olabilir. Eskiden bütün haberler, fotoğraflarıyla
// birlikte tek belgede ("store/news") duruyordu; belge dolunca yeni haber kaydedilemiyordu.
// Artık "store/news" yalnızca yazıları ve fotoğraf kimliklerini (imageIds) tutar,
// her fotoğraf kendi belgesinde ("store/haber-gorsel-...") durur.
// Eski biçimdeki haberler okunmaya devam eder ve ilk kayıtta yeni biçime taşınır.
import { doc, getDoc, getDocFromServer, setDoc, deleteDoc, runTransaction } from 'firebase/firestore'
import { db } from '../firebase'

const NEWS = () => doc(db, 'store', 'news')
const BACKUP = () => doc(db, 'store', 'news_yedek')
const imageDoc = (id) => doc(db, 'store', id)

const cache = new Map()    // fotoğraf kimliği -> data URL
const pending = new Map()  // fotoğraf kimliği -> süren istek

const inlineImages = (n) => n.images?.length ? n.images : (n.image ? [n.image] : [])
const isOldFormat = (n) => inlineImages(n).length > 0

export function withTimeout(promise, ms = 60000) {
  let t
  const limit = new Promise((_, reject) => { t = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), ms) })
  return Promise.race([promise, limit]).finally(() => clearTimeout(t))
}

export function loadImage(id) {
  if (cache.has(id)) return Promise.resolve(cache.get(id))
  if (!pending.has(id)) {
    pending.set(id, withTimeout(getDoc(imageDoc(id)))
      .then(s => { const data = s.exists() ? s.data().data : null; if (data) cache.set(id, data); return data })
      .finally(() => pending.delete(id)))
  }
  return pending.get(id)
}

export const loadImages = async (item) => (await Promise.all((item.imageIds || []).map(loadImage))).filter(Boolean)

// Veritabanındaki haberi, sayfaların kullandığı biçime (image / images) çevirir
export function hydrate(item) {
  if (!item.imageIds) return item
  const images = item.imageIds.map(id => cache.get(id)).filter(Boolean)
  return { ...item, images, image: images[0] || null }
}

// Yeni fotoğrafları kendi belgelerine yazar; zaten kayıtlı olanları tekrar yüklemez
async function storeImages(images, prefix, known = []) {
  return Promise.all(images.map(async (data, i) => {
    const existing = known.find(id => cache.get(id) === data)
    if (existing) return existing
    const id = `haber-gorsel-${prefix}-${i}`
    await withTimeout(setDoc(imageDoc(id), { data }))
    cache.set(id, data)
    return id
  }))
}

const toStored = ({ image, images, ...rest }, imageIds) => ({ ...rest, imageIds })

// change: güncel listeyi alıp yeni listeyi döndüren fonksiyon.
// Listeyi her seferinde sunucudan okur; böylece iki kişi aynı anda haber girse de biri diğerini silmez.
async function saveList(change, fallback) {
  const snap = await withTimeout(getDocFromServer(NEWS()))
  const current = snap.exists() ? snap.data().items || [] : fallback
  const moved = new Map()

  if (current.some(isOldFormat)) {
    if (snap.exists() && !(await withTimeout(getDoc(BACKUP()))).exists()) await withTimeout(setDoc(BACKUP(), snap.data()))
    for (const n of current.filter(isOldFormat)) moved.set(n.id, await storeImages(inlineImages(n), n.id))
  }

  return withTimeout(runTransaction(db, async (tx) => {
    const s = await tx.get(NEWS())
    const items = (s.exists() ? s.data().items || [] : fallback).map(n => moved.has(n.id) && isOldFormat(n) ? toStored(n, moved.get(n.id)) : n)
    const next = change(items)
    tx.set(NEWS(), { items: next })
    return next
  }))
}

export async function createNews(form, fallback) {
  const id = Date.now()
  const item = toStored({ ...form, id }, await storeImages(form.images || [], id))
  return saveList(items => [item, ...items], fallback)
}

export async function editNews(id, form, fallback) {
  const known = form.imageIds || []
  const imageIds = await storeImages(form.images || [], `${id}-${Date.now()}`, known)
  const next = await saveList(items => items.map(n => n.id === id ? toStored({ ...n, ...form }, imageIds) : n), fallback)
  removeImages(known.filter(x => !imageIds.includes(x)))
  return next
}

export const publishNews = (id, published, fallback) =>
  saveList(items => items.map(n => n.id === id ? { ...n, published } : n), fallback)

export async function removeNews(item, fallback) {
  const next = await saveList(items => items.filter(n => n.id !== item.id), fallback)
  removeImages(item.imageIds || [])
  return next
}

// Artık kullanılmayan fotoğraflar; silinemezse haberi etkilemez
const removeImages = (ids) => ids.forEach(id => { cache.delete(id); deleteDoc(imageDoc(id)).catch(() => {}) })

export function saveErrorMessage(err) {
  const code = String(err?.code || '')
  if (code.includes('permission-denied')) return 'Kaydedilemedi: veritabanı izin vermedi. Firebase kurallarını kontrol edin.'
  if (code.includes('unavailable') || code.includes('timeout')) return 'Kaydedilemedi: bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.'
  if (code.includes('resource-exhausted')) return 'Kaydedilemedi: Firebase günlük kullanım sınırı doldu.'
  return 'Kaydedilemedi. Yazdıklarınız duruyor, tekrar deneyin.'
}

// Fotoğrafı web için küçültür. Tek fotoğraf 1 MB belge sınırının rahatça altında kalır.
export async function prepareNewsImage(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error(`"${file.name}" açılamadı. JPG veya PNG olarak kaydedip tekrar deneyin.`))
      i.src = url
    })
    for (const [max, quality] of [[1600, .82], [1400, .76], [1200, .7], [1000, .62]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.naturalWidth * k)
      canvas.height = Math.round(img.naturalHeight * k)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.length < 700000) return data
    }
    throw new Error(`"${file.name}" çok büyük, küçültülemedi.`)
  } finally {
    URL.revokeObjectURL(url)
  }
}
