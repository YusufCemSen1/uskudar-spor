// Üyelik başvuruları: her başvuru kendi belgesinde durur ("store/basvuru-...").
// Başvuran kişi yalnızca kendi belgesini yazar; mevcut listeyi okumaz ve değiştirmez.
import { collection, deleteDoc, doc, documentId, onSnapshot, query, runTransaction, serverTimestamp, updateDoc, where } from 'firebase/firestore'
import { db } from '../firebase'
import { withTimeout } from './newsStore'

export const BRANCHES = ['Futbol', 'Basketbol', 'Voleybol', 'Masa Tenisi']
export const EMPTY_APPLICATION = { name: '', phone: '', email: '', branch: BRANCHES[0], note: '' }

const clean = (v, max) => String(v || '').trim().slice(0, max)

export function applicationError(form) {
  if (clean(form.name, 80).length < 3) return 'Ad soyad yazın.'
  if (clean(form.phone, 20).replace(/\D/g, '').length < 10) return 'Geçerli bir telefon numarası yazın.'
  if (!/^\S+@\S+\.\S{2,}$/.test(clean(form.email, 120))) return 'Geçerli bir e-posta yazın.'
  return null
}

// Bot koruması: bir saatte en fazla bu kadar başvuru kabul edilir.
// Asıl sınırı veritabanı kuralı uygular (firestore.rules); sayı değişirse orası da değişmeli.
const HOURLY_LIMIT = 30
const HOUR = 60 * 60 * 1000
const COUNTER = () => doc(db, 'sayac', 'basvuru')

// Başvuru ile sayaç aynı anda yazılır; biri reddedilirse ikisi de yazılmaz
const writeApplication = (id, data, flip) => withTimeout(runTransaction(db, async (tx) => {
  const s = await tx.get(COUNTER())
  const old = s.exists() ? s.data() : null
  const newHour = !old || (Date.now() >= old.start.toMillis() + HOUR) !== flip
  if (!newHour && old.count >= HOURLY_LIMIT) throw Object.assign(new Error('busy'), { code: 'busy' })
  tx.set(COUNTER(), newHour
    ? { start: serverTimestamp(), count: 1, last: id }
    : { start: old.start, count: old.count + 1, last: id })
  tx.set(doc(db, 'store', id), data)
}))

export async function sendApplication(form) {
  const now = Date.now()
  const id = `basvuru-${now}-${Math.random().toString(36).slice(2, 8)}`
  const data = {
    name: clean(form.name, 80),
    phone: clean(form.phone, 20),
    email: clean(form.email, 120),
    branch: BRANCHES.includes(form.branch) ? form.branch : BRANCHES[0],
    note: clean(form.note, 500),
    date: new Date(now).toISOString().slice(0, 10),
    status: 'pending',
  }
  try { await writeApplication(id, data, false) }
  catch (err) {
    // Telefonun saati yanlışsa "yeni saat başladı mı" tahmini tutmaz; diğer ihtimalle bir kez daha dene
    if (err?.code !== 'permission-denied') throw err
    await writeApplication(id, data, true)
  }
}

// ── Yönetici tarafı ──
export function watchApplications(onData, onError) {
  const q = query(collection(db, 'store'), where(documentId(), '>=', 'basvuru-'), where(documentId(), '<', 'basvuru.'))
  return onSnapshot(q, s => onData(s.docs.map(d => ({ ...d.data(), id: d.id, isApplication: true })).reverse()), onError)
}

const editList = (change) => withTimeout(runTransaction(db, async (tx) => {
  const ref = doc(db, 'store', 'members')
  const s = await tx.get(ref)
  if (s.exists()) tx.set(ref, { ...s.data(), items: change(s.data().items || []) })
}))

export const setMemberStatus = (m, status) => m.isApplication
  ? withTimeout(updateDoc(doc(db, 'store', m.id), { status }))
  : editList(items => items.map(x => x.id === m.id ? { ...x, status } : x))

export const removeMember = (m) => m.isApplication
  ? withTimeout(deleteDoc(doc(db, 'store', m.id)))
  : editList(items => items.filter(x => x.id !== m.id))

// Eski üye hesaplarında kalan şifreler. Üye girişi kapalı olduğu için artık kullanılmıyor.
const OLD_ACCOUNTS = () => doc(db, 'auth', 'users')
export const watchOldPasswords = (onCount) =>
  onSnapshot(OLD_ACCOUNTS(), s => onCount(s.exists() ? (s.data().items || []).filter(u => 'password' in u || 'password2' in u).length : 0), () => onCount(0))
export const removeOldPasswords = () => withTimeout(runTransaction(db, async (tx) => {
  const s = await tx.get(OLD_ACCOUNTS())
  if (s.exists()) tx.set(OLD_ACCOUNTS(), { ...s.data(), items: (s.data().items || []).map(({ password, password2, ...rest }) => rest) })
}))
