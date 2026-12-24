import React, { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useStore } from '../context/StoreContext'
import { useSite } from '../context/SiteContext'
import { useToast } from '../components/Toast'
import { ConfirmProvider, useConfirm } from '../components/ConfirmDialog'
import { prepareNewsImage, saveErrorMessage } from '../lib/newsStore'
import { removeMember, removeOldPasswords, setMemberStatus, watchOldPasswords } from '../lib/applications'
import { downloadBackup } from '../lib/backup'

const TABS = [
  { id: 'news',     label: '📰 Haberler' },
  { id: 'fixtures', label: '📅 Fikstür' },
  { id: 'products', label: '🛍️ Ürünler' },
  { id: 'players',  label: '👥 Kadro' },
  { id: 'members',  label: '📋 Üyeler' },
  { id: 'site',     label: '⚙️ Site Ayarları' },
]

const BRANCHES = ['Futbol','Basketbol','Voleybol','Masa Tenisi']
const POS_FOOTBALL = ['Kaleci','Defans','Orta Saha','Forvet']
const POS_BASKETBALL = ['Pivot','Center','Forward','Guard','Point Guard']
const PRODUCT_CATS = ['Giyim','Aksesuar','Ekipman','Hediyelik']

function resizeImage(file, maxW = 800, maxH = 600, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = ev => {
      const img = new Image()
      img.onload = () => {
        let { width, height } = img
        if (width > maxW || height > maxH) {
          const ratio = Math.min(maxW / width, maxH / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = () => reject(new Error(`"${file.name}" açılamadı. JPG veya PNG olarak kaydedip tekrar deneyin.`))
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  })
}

function ImageUpload({ value, onChange, label = 'Fotoğraf Ekle', square = false }) {
  const ref = useRef()
  const handleFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const compressed = await resizeImage(file)
    onChange(compressed)
  }
  const h = value ? (square ? 120 : 160) : 80
  return (
    <div>
      <div onClick={() => ref.current.click()}
        style={{ width: square ? 120 : '100%', height: h, border: '2px dashed var(--border)', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: '#fafafa', position: 'relative', transition: 'border-color .2s' }}
        onMouseOver={e => e.currentTarget.style.borderColor = 'var(--green)'}
        onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}>
        {value
          ? <img src={value} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}><div style={{ fontSize: 28 }}>📷</div><div style={{ fontSize: 12, marginTop: 4 }}>{label}</div></div>
        }
        {value && (
          <div onClick={e => { e.stopPropagation(); onChange(null) }}
            style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,.55)', color: '#fff', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, cursor: 'pointer' }}>×</div>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
    </div>
  )
}

// ── HABERLER ─────────────────────────────────────────────────────────────────
function MultiImageUpload({ images = [], onChange, prepare = resizeImage }) {
  const ref = useRef()
  const toast = useToast()
  const handleFile = async (e) => {
    const files = Array.from(e.target.files)
    const results = await Promise.allSettled(files.map(f => prepare(f)))
    results.filter(r => r.status === 'rejected').forEach(r => toast(r.reason.message, 'error'))
    onChange([...images, ...results.filter(r => r.status === 'fulfilled').map(r => r.value)])
    e.target.value = ''
  }
  return (
    <div>
      <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:8 }}>
        {images.map((img, i) => (
          <div key={i} style={{ position:'relative', width:100, height:80 }}>
            <img src={img} style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:6, border:'1px solid var(--border)' }} />
            <button onClick={() => onChange(images.filter((_,j) => j !== i))}
              style={{ position:'absolute', top:2, right:2, background:'rgba(0,0,0,.6)', color:'#fff', border:'none', borderRadius:'50%', width:20, height:20, fontSize:12, cursor:'pointer', lineHeight:1 }}>×</button>
            {i === 0 && <div style={{ position:'absolute', bottom:2, left:2, background:'var(--green)', color:'#fff', fontSize:9, padding:'1px 5px', borderRadius:3, fontWeight:700 }}>ANA</div>}
          </div>
        ))}
        <div onClick={() => ref.current.click()}
          style={{ width:100, height:80, border:'2px dashed var(--border)', borderRadius:6, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'var(--text-muted)', fontSize:11, gap:4, transition:'border-color .2s' }}
          onMouseOver={e => e.currentTarget.style.borderColor='var(--green)'}
          onMouseOut={e => e.currentTarget.style.borderColor='var(--border)'}>
          <span style={{ fontSize:22 }}>📷</span>
          <span>Görsel Ekle</span>
        </div>
      </div>
      <div style={{ fontSize:11, color:'var(--text-muted)' }}>İlk görsel ana fotoğraf olarak kullanılır. Birden fazla seçebilirsiniz.</div>
      <input ref={ref} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={handleFile} />
    </div>
  )
}

function NewsTab() {
  const { news, addNews, updateNews, setNewsPublished, deleteNews, loadNewsImages } = useStore()
  const toast = useToast()
  const ask = useConfirm()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [show, setShow] = useState('all') // all | live | hidden
  const [editing, setEditing] = useState(null)
  const empty = { title: '', category: 'Futbol', icon: '📰', date: new Date().toISOString().slice(0,10), content: '', images: [], published: true }
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(null) // 'save' ya da işlem yapılan haberin kimliği

  const openNew  = () => { setForm(empty); setEditing('new') }
  const openEdit = async (item) => {
    if (busy) return
    setBusy(item.id)
    try {
      setForm({ ...item, images: await loadNewsImages(item) })
      setEditing(item.id)
    } catch { toast('Haberin fotoğrafları yüklenemedi, tekrar deneyin.', 'error') }
    setBusy(null)
  }
  const cancel   = () => { setEditing(null) }

  const save = async () => {
    if (busy) return
    if (!form.title.trim()) { toast('Başlık zorunlu', 'error'); return }
    setBusy('save')
    try {
      if (editing === 'new') await addNews(form); else await updateNews(editing, form)
      toast(editing === 'new' ? 'Haber eklendi ✓' : 'Güncellendi ✓')
      cancel()
    } catch (err) { toast(saveErrorMessage(err), 'error') }
    setBusy(null)
  }

  const remove = async (item) => {
    if (busy || !await ask({ title: 'Bu haber silinsin mi?', name: item.title, image: item.image, text: 'Haber ve fotoğrafları siteden kalıcı olarak silinir, geri alınamaz. Sadece gizlemek için "Yayından kaldır"ı kullanabilirsiniz.' })) return
    setBusy(item.id)
    try { await deleteNews(item); toast('Haber silindi ✓'); cancel() } catch (err) { toast(saveErrorMessage(err), 'error') }
    setBusy(null)
  }

  const togglePublished = async (item) => {
    if (busy) return
    setBusy(item.id)
    try {
      await setNewsPublished(item.id, !item.published)
      toast(item.published ? 'Haber yayından kaldırıldı' : 'Haber yayında ✓')
    } catch (err) { toast(saveErrorMessage(err), 'error') }
    setBusy(null)
  }

  const q = search.trim().toLocaleLowerCase('tr')
  const visible = news.filter(n =>
    (show === 'all' || (show === 'live') === !!n.published) &&
    (!q || `${n.title} ${n.category}`.toLocaleLowerCase('tr').includes(q)))

  if (editing !== null) return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <button onClick={cancel} className="btn" style={{ background:'#f0f0f0' }}>← Geri</button>
        <h3 style={{ margin:0 }}>{editing === 'new' ? 'Yeni Haber' : 'Haberi Düzenle'}</h3>
      </div>
      <div style={{ display:'grid', gap:14 }}>
        <div>
          <div style={{ fontWeight:600, fontSize:13, marginBottom:8 }}>📷 Görseller (çoklu)</div>
          <MultiImageUpload prepare={prepareNewsImage} images={form.images || []} onChange={imgs => setForm(f => ({ ...f, images: imgs }))} />
        </div>
        <div className="form-group"><label className="form-label">Başlık *</label><input className="form-input" value={form.title} onChange={e => setForm(f => ({ ...f, title:e.target.value }))} />
          <div style={{ fontSize:12, marginTop:6, color: form.title.length > 70 ? '#b45309' : 'var(--text-muted)' }}>
            {form.title.length > 70 ? `${form.title.length} karakter: uzun başlık ana sayfada küçük yazılır. Maç saati, yer gibi bilgileri İçerik alanına yazın.` : 'En iyi görünüm için 70 karaktere kadar kısa bir başlık yazın.'}
          </div>
        </div>
        <div className="admin-news-row">
          <div className="form-group"><label className="form-label">Kategori</label>
            <select className="form-input" value={form.category} onChange={e => setForm(f => ({ ...f, category:e.target.value }))}>
              {[...BRANCHES,'Genel'].map(b => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Tarih</label><input type="date" className="form-input" value={form.date} onChange={e => setForm(f => ({ ...f, date:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">İkon</label><input className="form-input" value={form.icon} onChange={e => setForm(f => ({ ...f, icon:e.target.value }))} /></div>
          <div className="form-group" style={{ alignSelf:'end' }}>
            <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', height:42 }}>
              <input type="checkbox" checked={form.published} onChange={e => setForm(f => ({ ...f, published:e.target.checked }))} /> Yayında
            </label>
          </div>
        </div>
        <div className="form-group"><label className="form-label">İçerik</label><textarea className="form-input form-textarea" style={{ height:120 }} value={form.content} onChange={e => setForm(f => ({ ...f, content:e.target.value }))} /></div>
        <div className="panel-form-actions">
          <button className="btn btn-primary" onClick={save} disabled={!!busy}>{busy === 'save' ? 'Kaydediliyor…' : 'Kaydet'}</button>
          <button className="btn btn-cancel" onClick={cancel} disabled={!!busy}>Vazgeç</button>
          {editing !== 'new' && <button className="btn btn-delete" onClick={() => remove(news.find(n => n.id === editing) || form)} disabled={!!busy}>🗑 Haberi sil</button>}
        </div>
      </div>
    </div>
  )

  return (
    <div>
      <div className="panel-head">
        <h3>Haberler ({news.length})</h3>
        <button className="btn btn-primary" onClick={openNew}>+ Haber Ekle</button>
      </div>
      <div className="panel-filter">
        <input className="form-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Haber ara" aria-label="Haber ara" />
        <select className="form-input" value={show} onChange={e => setShow(e.target.value)} aria-label="Duruma göre göster">
          <option value="all">Tümü</option>
          <option value="live">Yayında</option>
          <option value="hidden">Gizli</option>
        </select>
      </div>
      <div className="panel-list">
        {visible.length === 0 && <div style={{ textAlign:'center', padding:32, color:'var(--text-muted)' }}>{news.length ? 'Aramanıza uyan haber yok.' : 'Henüz haber yok. "Haber Ekle" ile ilk haberi girin.'}</div>}
        {visible.map(item => (
          <div key={item.id} className="panel-row" aria-busy={busy === item.id}>
            <div className="panel-thumb">{item.image ? <img src={item.image} alt="" /> : (item.icon || '📰')}</div>
            <div className="panel-info">
              <div className="panel-title" title={item.title}>{item.title}</div>
              <div className="panel-meta">
                <span className={`panel-badge${item.published ? ' is-live' : ''}`}>{item.published ? 'Yayında' : 'Gizli'}</span>
                {item.category} · {item.date}
                {item.published && <button className="panel-link" onClick={() => navigate(`/haberler?haber=${item.id}`)}>Sitede gör</button>}
              </div>
            </div>
            <div className="panel-actions">
              <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => openEdit(item)}>Düzenle</button>
              <button className="btn btn-cancel btn-sm" disabled={!!busy} onClick={() => togglePublished(item)}>{item.published ? 'Yayından kaldır' : 'Yayınla'}</button>
              <button className="btn btn-delete btn-sm" disabled={!!busy} onClick={() => remove(item)}>🗑 Sil</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── ÜRÜNLER ───────────────────────────────────────────────────────────────────
function ProductsTab() {
  const { products, addProduct, updateProduct, deleteProduct } = useStore()
  const toast = useToast()
  const ask = useConfirm()
  const [editing, setEditing] = useState(null)
  const empty = { name:'', desc:'', icon:'📦', price:'', discountPrice:'', stock:'', category:'Giyim', images:[], sizes:[], colors:[] }
  const [form, setForm] = useState(empty)
  const [sizesInput, setSizesInput] = useState('')
  const [colorsInput, setColorsInput] = useState('')

  const openNew  = () => { setForm(empty); setSizesInput(''); setColorsInput(''); setEditing('new') }
  const openEdit = (item) => {
    const images = item.images || (item.image ? [item.image] : [])
    setForm({ ...item, images }); setSizesInput(item.sizes?.join(',') || ''); setColorsInput(item.colors?.join(',') || ''); setEditing(item.id)
  }
  const cancel   = () => setEditing(null)

  const save = () => {
    if (!form.name.trim() || !form.price) { toast('İsim ve fiyat zorunlu', 'error'); return }
    const data = { ...form, price: parseFloat(form.price), discountPrice: form.discountPrice ? parseFloat(form.discountPrice) : null, stock: parseInt(form.stock) || 0, sizes: sizesInput.split(',').map(s => s.trim()).filter(Boolean), colors: colorsInput.split(',').map(s => s.trim()).filter(Boolean), image: form.images?.[0] || null }
    if (editing === 'new') addProduct(data); else updateProduct(editing, data)
    toast(editing === 'new' ? 'Ürün eklendi ✓' : 'Güncellendi ✓')
    cancel()
  }

  if (editing !== null) return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <button onClick={cancel} className="btn" style={{ background:'#f0f0f0' }}>← Geri</button>
        <h3 style={{ margin:0 }}>{editing === 'new' ? 'Yeni Ürün' : 'Ürünü Düzenle'}</h3>
      </div>
      <div style={{ display:'grid', gap:14 }}>
        <MultiImageUpload images={form.images || []} onChange={imgs => setForm(f => ({ ...f, images: imgs }))} />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 80px', gap:12 }}>
          <div className="form-group"><label className="form-label">Ürün Adı *</label><input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">İkon</label><input className="form-input" value={form.icon} onChange={e => setForm(f => ({ ...f, icon:e.target.value }))} /></div>
        </div>
        <div className="form-group"><label className="form-label">Açıklama</label><textarea className="form-input form-textarea" style={{ height:70 }} value={form.desc} onChange={e => setForm(f => ({ ...f, desc:e.target.value }))} /></div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr 1fr', gap:12 }}>
          <div className="form-group"><label className="form-label">Fiyat ₺ *</label><input type="number" className="form-input" value={form.price} onChange={e => setForm(f => ({ ...f, price:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">İndirimli ₺</label><input type="number" className="form-input" value={form.discountPrice || ''} onChange={e => setForm(f => ({ ...f, discountPrice:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Stok</label><input type="number" className="form-input" value={form.stock} onChange={e => setForm(f => ({ ...f, stock:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Kategori</label>
            <select className="form-input" value={form.category} onChange={e => setForm(f => ({ ...f, category:e.target.value }))}>
              {PRODUCT_CATS.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div className="form-group"><label className="form-label">Bedenler (virgülle)</label><input className="form-input" value={sizesInput} onChange={e => setSizesInput(e.target.value)} placeholder="S,M,L,XL" /></div>
          <div className="form-group"><label className="form-label">Renkler (virgülle)</label><input className="form-input" value={colorsInput} onChange={e => setColorsInput(e.target.value)} placeholder="Yeşil,Beyaz" /></div>
        </div>
        <button className="btn btn-primary" onClick={save}>Kaydet</button>
      </div>
    </div>
  )

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <h3 style={{ margin:0 }}>Ürünler ({products.length})</h3>
        <button className="btn btn-primary" onClick={openNew}>+ Ürün Ekle</button>
      </div>
      <div className="panel-list">
        {products.map(item => (
          <div key={item.id} className="panel-row">
            <div style={{ width:56, height:56, borderRadius:6, overflow:'hidden', flexShrink:0, background:'var(--green-pale)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:24 }}>
              {(item.images?.[0] || item.image) ? <img src={item.images?.[0] || item.image} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : item.icon}
            </div>
            <div className="panel-info">
              <div style={{ fontWeight:700, fontSize:14 }}>{item.name}</div>
              <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                {item.discountPrice ? <><span style={{ color:'var(--green)', fontWeight:700 }}>{item.discountPrice}₺</span> <span style={{ textDecoration:'line-through' }}>{item.price}₺</span></> : <span>{item.price}₺</span>} · Stok:{item.stock} · {item.category}
              </div>
            </div>
            <div className="panel-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => openEdit(item)}>Düzenle</button>
              <button className="btn btn-delete btn-sm" onClick={async () => { if (await ask({ title:'Bu ürün silinsin mi?', name:item.name, image:item.images?.[0] || item.image })) { deleteProduct(item.id); toast('Silindi') } }}>🗑 Sil</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── OYUNCU KADROLARI ─────────────────────────────────────────────────────────
function PlayersTab() {
  const { players, addTeam, updateTeam, deleteTeam, addPlayer, updatePlayer, deletePlayer } = useStore()
  const toast = useToast()
  const ask = useConfirm()
  const [view, setView] = useState('teams')
  const [teamForm, setTeamForm] = useState({ branch:'Futbol', team:'' })
  const [playerForm, setPlayerForm] = useState({ name:'', number:'', position:'', age:'', image:null, bio:'', birthYear:'', nationality:'', height:'', weight:'', foot:'', achievements:[] })
  const [activeTeamId, setActiveTeamId] = useState(null)
  const [activePlayerId, setActivePlayerId] = useState(null)

  const activeTeam = players.find(t => t.id === activeTeamId)

  const saveTeam = () => {
    if (!teamForm.team.trim()) { toast('Takım adı zorunlu','error'); return }
    if (view === 'newteam') addTeam(teamForm); else updateTeam(activeTeamId, teamForm)
    toast('Kaydedildi ✓'); setView('teams')
  }

  const savePlayer = () => {
    if (!playerForm.name.trim()) { toast('İsim zorunlu','error'); return }
    const data = { ...playerForm, number:parseInt(playerForm.number)||0, age:parseInt(playerForm.age)||0 }
    if (view === 'newplayer') addPlayer(activeTeamId, data); else updatePlayer(activeTeamId, activePlayerId, data)
    toast('Kaydedildi ✓'); setView('teamdetail')
  }

  if (view === 'teams') return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <h3 style={{ margin:0 }}>Takımlar ({players.length})</h3>
        <button className="btn btn-primary" onClick={() => { setTeamForm({ branch:'Futbol', team:'' }); setView('newteam') }}>+ Takım Ekle</button>
      </div>
      <div className="panel-list">
        {players.map(t => (
          <div key={t.id} className="panel-row">
            <div className="panel-info">
              <div style={{ fontWeight:700 }}>{t.team}</div>
              <div style={{ fontSize:12, color:'var(--text-muted)' }}>{t.branch} · {t.players?.length||0} oyuncu</div>
            </div>
            <div className="panel-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => { setActiveTeamId(t.id); setView('teamdetail') }}>Kadroyu Gör</button>
              <button className="btn btn-secondary btn-sm" onClick={() => { setActiveTeamId(t.id); setTeamForm({ branch:t.branch, team:t.team }); setView('editteam') }}>Düzenle</button>
              <button className="btn btn-delete btn-sm" onClick={async () => { if (await ask({ title:'Bu takım silinsin mi?', name:`${t.team} (${t.branch})`, text:'Takım ve içindeki bütün oyuncular silinir, geri alınamaz.' })) { deleteTeam(t.id); toast('Silindi') } }}>🗑 Sil</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  if (view === 'newteam' || view === 'editteam') return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <button onClick={() => setView('teams')} className="btn" style={{ background:'#f0f0f0' }}>← Geri</button>
        <h3 style={{ margin:0 }}>{view === 'newteam' ? 'Yeni Takım' : 'Takımı Düzenle'}</h3>
      </div>
      <div style={{ display:'grid', gap:14, maxWidth:400 }}>
        <div className="form-group"><label className="form-label">Branş</label>
          <select className="form-input" value={teamForm.branch} onChange={e => setTeamForm(f => ({ ...f, branch:e.target.value }))}>
            {BRANCHES.map(b => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div className="form-group"><label className="form-label">Takım Adı *</label><input className="form-input" value={teamForm.team} onChange={e => setTeamForm(f => ({ ...f, team:e.target.value }))} placeholder="A Takım, Kadın Takım..." /></div>
        <button className="btn btn-primary" onClick={saveTeam}>Kaydet</button>
      </div>
    </div>
  )

  if (view === 'teamdetail' && activeTeam) return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <button onClick={() => setView('teams')} className="btn" style={{ background:'#f0f0f0' }}>← Takımlar</button>
        <h3 style={{ margin:0 }}>{activeTeam.team} — {activeTeam.branch}</h3>
        <button className="btn btn-primary btn-sm" style={{ marginLeft:'auto' }} onClick={() => { setPlayerForm({ name:'', number:'', position:'', age:'', image:null }); setView('newplayer') }}>+ Oyuncu Ekle</button>
      </div>
      {(!activeTeam.players || activeTeam.players.length === 0) && <div style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>Henüz oyuncu yok. "Oyuncu Ekle" butonuna tıklayın.</div>}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:12 }}>
        {activeTeam.players?.map(pl => (
          <div key={pl.id} style={{ background:'#fff', border:'1px solid var(--border)', borderRadius:10, overflow:'hidden' }}>
            <div style={{ height:100, background:'var(--green-pale)', display:'flex', alignItems:'center', justifyContent:'center', position:'relative' }}>
              {pl.image ? <img src={pl.image} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : <div style={{ fontSize:44 }}>👤</div>}
              <div style={{ position:'absolute', top:6, left:6, background:'var(--green)', color:'#fff', borderRadius:5, padding:'2px 7px', fontWeight:900, fontSize:13 }}>#{pl.number}</div>
            </div>
            <div style={{ padding:'10px 10px 12px', textAlign:'center' }}>
              <div style={{ fontWeight:700, fontSize:13 }}>{pl.name}</div>
              <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:8 }}>{pl.position}{pl.age ? ` · ${pl.age} yaş` : ''}</div>
              <div style={{ display:'flex', gap:6, justifyContent:'center' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => { setActivePlayerId(pl.id); setPlayerForm({ bio:'', birthYear:'', nationality:'', height:'', weight:'', foot:'', achievements:[], ...pl }); setView('editplayer') }}>Düzenle</button>
                <button className="btn btn-delete btn-sm" onClick={async () => { if (await ask({ title:'Bu oyuncu silinsin mi?', name:pl.name, image:pl.image })) { deletePlayer(activeTeamId, pl.id); toast('Silindi') } }}>🗑 Sil</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  if (view === 'newplayer' || view === 'editplayer') return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
        <button onClick={() => setView('teamdetail')} className="btn" style={{ background:'#f0f0f0' }}>← Geri</button>
        <h3 style={{ margin:0 }}>{view === 'newplayer' ? 'Yeni Oyuncu' : 'Oyuncuyu Düzenle'}</h3>
      </div>
      <div style={{ display:'grid', gap:14, maxWidth:560 }}>
        <ImageUpload value={playerForm.image} onChange={v => setPlayerForm(f => ({ ...f, image:v }))} label="Oyuncu Fotoğrafı" square />
        <div className="form-group"><label className="form-label">Ad Soyad *</label><input className="form-input" value={playerForm.name} onChange={e => setPlayerForm(f => ({ ...f, name:e.target.value }))} /></div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12 }}>
          <div className="form-group"><label className="form-label">Forma No</label><input type="number" className="form-input" value={playerForm.number} onChange={e => setPlayerForm(f => ({ ...f, number:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Yaş</label><input type="number" className="form-input" value={playerForm.age} onChange={e => setPlayerForm(f => ({ ...f, age:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Pozisyon</label>
            <select className="form-input" value={playerForm.position} onChange={e => setPlayerForm(f => ({ ...f, position:e.target.value }))}>
              <option value="">Seç...</option>
              {(activeTeam?.branch === 'Basketbol' ? POS_BASKETBALL : POS_FOOTBALL).map(p => <option key={p}>{p}</option>)}
              <option>Diğer</option>
            </select>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12 }}>
          <div className="form-group"><label className="form-label">Doğum Yılı</label><input className="form-input" value={playerForm.birthYear||''} onChange={e => setPlayerForm(f => ({ ...f, birthYear:e.target.value }))} placeholder="1998" /></div>
          <div className="form-group"><label className="form-label">Uyruk</label><input className="form-input" value={playerForm.nationality||''} onChange={e => setPlayerForm(f => ({ ...f, nationality:e.target.value }))} placeholder="Türk" /></div>
          <div className="form-group"><label className="form-label">Tercih Ayak</label>
            <select className="form-input" value={playerForm.foot||''} onChange={e => setPlayerForm(f => ({ ...f, foot:e.target.value }))}>
              <option value="">—</option><option>Sağ</option><option>Sol</option><option>Her İkisi</option>
            </select>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div className="form-group"><label className="form-label">Boy (cm)</label><input type="number" className="form-input" value={playerForm.height||''} onChange={e => setPlayerForm(f => ({ ...f, height:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Kilo (kg)</label><input type="number" className="form-input" value={playerForm.weight||''} onChange={e => setPlayerForm(f => ({ ...f, weight:e.target.value }))} /></div>
        </div>
        <div className="form-group">
          <label className="form-label">Biyografi</label>
          <textarea className="form-input form-textarea" style={{ height:100 }} value={playerForm.bio||''} onChange={e => setPlayerForm(f => ({ ...f, bio:e.target.value }))} placeholder="Oyuncu hakkında kısa bilgi..." />
        </div>
        <div>
          <label className="form-label">Başarılar</label>
          {(playerForm.achievements||[]).map((a, i) => (
            <div key={i} style={{ display:'flex', gap:6, marginBottom:6 }}>
              <input className="form-input" style={{ padding:'6px 10px', fontSize:12, flex:1 }} value={a} onChange={e => setPlayerForm(f => ({ ...f, achievements: f.achievements.map((x,j) => j===i ? e.target.value : x) }))} />
              <button onClick={() => setPlayerForm(f => ({ ...f, achievements: f.achievements.filter((_,j) => j!==i) }))} style={{ background:'#fee2e2', border:'none', borderRadius:6, padding:'4px 10px', color:'#c00', cursor:'pointer', fontWeight:700 }}>×</button>
            </div>
          ))}
          <button onClick={() => setPlayerForm(f => ({ ...f, achievements: [...(f.achievements||[]), ''] }))} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'4px 12px', cursor:'pointer', fontWeight:700 }}>+ Başarı Ekle</button>
        </div>
        <button className="btn btn-primary" onClick={savePlayer}>Kaydet</button>
      </div>
    </div>
  )

  return null
}

// ── ÜYELER ───────────────────────────────────────────────────────────────────
function MembersTab() {
  const { members, membersError } = useStore()
  const toast = useToast()
  const ask = useConfirm()
  const [busy, setBusy] = useState(null)
  const [oldPasswords, setOldPasswords] = useState(0)
  useEffect(() => watchOldPasswords(setOldPasswords), [])

  const run = async (id, job, done) => {
    setBusy(id)
    try { await job(); toast(done) } catch (err) { toast(saveErrorMessage(err), 'error') }
    setBusy(null)
  }
  const clearPasswords = async () => {
    if (await ask({ title: 'Eski üye şifreleri silinsin mi?', name: `${oldPasswords} hesap`, text: 'Yalnızca şifreler silinir; ad, e-posta ve üyelik bilgileri kalır. Geri alınamaz. Bu kişiler yeni giriş sistemi açılınca şifrelerini yeniden belirler.', confirm: 'Evet, şifreleri sil' }))
      run('sifre', removeOldPasswords, 'Eski şifreler silindi ✓')
  }

  return (
    <div>
      <div className="panel-head"><h3>Üyeler ve başvurular ({members.length})</h3></div>
      {oldPasswords > 0 && (
        <div style={{ background:'#fff4e5', border:'1px solid #f0b45b', borderRadius:10, padding:'14px 16px', marginBottom:16, fontSize:13.5, lineHeight:1.6, color:'#6b3f00' }}>
          <strong>{oldPasswords} eski üye hesabının şifresi veritabanında duruyor.</strong> Üye girişi yenilendiği için bunlara gerek kalmadı, silmenizi öneririz.
          <div style={{ marginTop:10 }}><button className="btn btn-danger btn-sm" disabled={!!busy} onClick={clearPasswords}>{busy === 'sifre' ? 'Siliniyor…' : 'Eski şifreleri sil'}</button></div>
        </div>
      )}
      {membersError && <div style={{ background:'#fdeaea', borderRadius:10, padding:'12px 16px', marginBottom:16, fontSize:13, color:'#b71c1c' }}>Üye listesi tam yüklenemedi. Sayfayı yenileyip tekrar deneyin.</div>}
      <div className="panel-list">
        {members.length === 0 && !membersError && <div style={{ textAlign:'center', padding:32, color:'var(--text-muted)' }}>Henüz başvuru yok.</div>}
        {members.map(m => (
          <div key={m.id} className="panel-row" aria-busy={busy === m.id}>
            <div style={{ width:40, height:40, borderRadius:'50%', background:'var(--green-pale)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, color:'var(--green-dark)', flexShrink:0 }}>
              {(m.name || '?').substring(0,2).toLocaleUpperCase('tr')}
            </div>
            <div className="panel-info">
              <div className="panel-title">{m.name}</div>
              <div className="panel-meta">
                <span className={`panel-badge${m.status === 'active' ? ' is-live' : ''}`}>{{ active:'Aktif', pending:'Bekliyor', inactive:'Pasif' }[m.status] || m.status}</span>
                {[m.branch, m.phone, m.email, m.date].filter(Boolean).join(' · ')}
              </div>
              {m.note && <div style={{ fontSize:12.5, marginTop:6, lineHeight:1.5 }}>{m.note}</div>}
            </div>
            <div className="panel-actions">
              <select className="form-input" style={{ fontSize:12, padding:'4px 8px' }} aria-label={`${m.name} durumu`} value={m.status} disabled={!!busy} onChange={e => run(m.id, () => setMemberStatus(m, e.target.value), 'Durum güncellendi ✓')}>
                <option value="active">Aktif</option>
                <option value="pending">Bekliyor</option>
                <option value="inactive">Pasif</option>
              </select>
              <button className="btn btn-delete btn-sm" disabled={!!busy} onClick={async () => { if (await ask({ title:'Bu kayıt silinsin mi?', name:`${m.name} (${m.email})` })) run(m.id, () => removeMember(m), 'Kayıt silindi ✓') }}>🗑 Sil</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── SİTE AYARLARI ────────────────────────────────────────────────────────────
function Section({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ border:'1px solid var(--border)', borderRadius:12, overflow:'hidden', marginBottom:16 }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ width:'100%', padding:'14px 18px', background: open ? 'var(--green)' : '#f8f9fa', border:'none', cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', fontWeight:700, fontSize:14, color: open ? '#fff' : 'var(--text)' }}>
        <span>{title}</span>
        <span style={{ fontSize:18 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && <div style={{ padding:'20px 18px', display:'grid', gap:14 }}>{children}</div>}
    </div>
  )
}

function BackupCard() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try {
      const size = await downloadBackup()
      toast(`Yedek indirildi ✓ (${(size / 1048576).toLocaleString('tr', { maximumFractionDigits: 1 })} MB)`)
    } catch (err) {
      toast(err?.code === 'permission-denied' ? 'Yedek alınamadı: oturumunuz kapanmış olabilir, yeniden giriş yapın.' : 'Yedek alınamadı. İnternetinizi kontrol edip tekrar deneyin.', 'error')
    }
    setBusy(false)
  }
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:14, alignItems:'center', justifyContent:'space-between', background:'var(--gray-bg)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 18px', marginBottom:20 }}>
      <div style={{ flex:'1 1 260px' }}>
        <div style={{ fontWeight:800, fontSize:14 }}>Yedek</div>
        <div style={{ fontSize:12, color:'var(--text-muted)', lineHeight:1.6, marginTop:4 }}>Haberler, ürünler, maçlar, kadro, üyeler ve ayarlar tek dosyada iner. İçinde üye bilgileri var, dosyayı kimseyle paylaşmayın.</div>
      </div>
      <button className="btn btn-secondary" onClick={download} disabled={busy}>{busy ? 'Hazırlanıyor…' : 'Yedek indir'}</button>
    </div>
  )
}

function SiteTab() {
  const { settings, updateSettings, updateBranch, updateAbout } = useSite()
  const { contact, updateContact } = useStore()
  const toast = useToast()

  // ── Temel bilgiler
  const [basic, setBasic] = useState({
    clubName: settings.clubName, clubShort: settings.clubShort,
    clubSub: settings.clubSub, slogan: settings.slogan,
    footerAbout: settings.footerAbout, logo: settings.logo,
    colorGreen: settings.colorGreen, colorDark: settings.colorDark, colorLight: settings.colorLight,
  })

  // ── Slider
  const [slides, setSlides] = useState(settings.slides)
  const setSlideField = (i, field, val) => setSlides(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: val } : s))
  const addSlide = () => setSlides(prev => [...prev, { tag: 'Genel', title: 'Yeni Slayt', sub: '', btn: 'Devamını Oku', image: null }])
  const removeSlide = (i) => setSlides(prev => prev.filter((_, idx) => idx !== i))

  // ── İstatistikler
  const [stats, setStats] = useState(settings.stats)
  const setStat = (i, field, val) => setStats(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: val } : s))

  // ── Ticker
  const [ticker, setTicker] = useState((settings.tickerItems || []).join('\n'))

  // ── İletişim
  const [ctc, setCtc] = useState({ ...contact })

  // ── Branşlar
  const BRANCH_IDS = ['futbol','basketbol','voleybol','masatenisi']
  const BRANCH_NAMES = { futbol:'Futbol', basketbol:'Basketbol', voleybol:'Voleybol', masatenisi:'Masa Tenisi' }
  const [branches, setBranches] = useState(() => {
    const b = {}
    BRANCH_IDS.forEach(id => { b[id] = { ...(settings.branches?.[id] || {}), achievements: [...(settings.branches?.[id]?.achievements || [])], teams: [...(settings.branches?.[id]?.teams || [])] } })
    return b
  })
  const setBranchField = (id, field, val) => setBranches(prev => ({ ...prev, [id]: { ...prev[id], [field]: val } }))
  const setBranchListItem = (id, field, i, val) => setBranches(prev => ({ ...prev, [id]: { ...prev[id], [field]: prev[id][field].map((x, j) => j === i ? val : x) } }))
  const addBranchListItem = (id, field) => setBranches(prev => ({ ...prev, [id]: { ...prev[id], [field]: [...(prev[id][field] || []), ''] } }))
  const removeBranchListItem = (id, field, i) => setBranches(prev => ({ ...prev, [id]: { ...prev[id], [field]: prev[id][field].filter((_, j) => j !== i) } }))

  // ── Hakkımızda
  const [about, setAbout] = useState({ ...settings.about })
  const setAboutField = (field, val) => setAbout(prev => ({ ...prev, [field]: val }))
  // Milestones
  const setMilestone = (i, field, val) => setAbout(prev => ({ ...prev, milestones: prev.milestones.map((m, j) => j === i ? { ...m, [field]: val } : m) }))
  const addMilestone = () => setAbout(prev => ({ ...prev, milestones: [...prev.milestones, { year: '', title: '', desc: '' }] }))
  const removeMilestone = (i) => setAbout(prev => ({ ...prev, milestones: prev.milestones.filter((_, j) => j !== i) }))
  // Values
  const setValue = (i, field, val) => setAbout(prev => ({ ...prev, values: prev.values.map((v, j) => j === i ? { ...v, [field]: val } : v) }))
  const addValue = () => setAbout(prev => ({ ...prev, values: [...prev.values, { icon: '⭐', title: '', desc: '' }] }))
  const removeValue = (i) => setAbout(prev => ({ ...prev, values: prev.values.filter((_, j) => j !== i) }))
  // Board
  const setBoard = (i, field, val) => setAbout(prev => ({ ...prev, board: prev.board.map((b, j) => j === i ? { ...b, [field]: val } : b) }))
  const addBoard = () => setAbout(prev => ({ ...prev, board: [...prev.board, { name: '', title: '', icon: '👤', image: null }] }))
  const removeBoard = (i) => setAbout(prev => ({ ...prev, board: prev.board.filter((_, j) => j !== i) }))

  const saveAll = () => {
    updateSettings({ ...basic, slides, stats, tickerItems: ticker.split('\n').map(s => s.trim()).filter(Boolean) })
    updateContact(ctc)
    BRANCH_IDS.forEach(id => updateBranch(id, branches[id]))
    updateAbout(about)
    toast('Tüm ayarlar kaydedildi ✓')
  }

  const inputSm = { padding:'6px 10px', fontSize:12 }

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
        <h3 style={{ margin:0 }}>⚙️ Site Ayarları</h3>
        <button className="btn btn-primary" onClick={saveAll}>💾 Tümünü Kaydet</button>
      </div>

      <BackupCard />

      {/* 1 — Temel Bilgiler */}
      <Section title="🏷️ Temel Bilgiler" defaultOpen>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          <div className="form-group" style={{ gridColumn:'span 2' }}>
            <label className="form-label">🖼️ Kulüp Logosu</label>
            <ImageUpload value={basic.logo} onChange={v => setBasic(f => ({ ...f, logo:v }))} label="Logo Yükle" square />
          </div>
          <div className="form-group"><label className="form-label">Kulüp Tam Adı</label><input className="form-input" value={basic.clubName} onChange={e => setBasic(f => ({ ...f, clubName:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Kısa Ad (navbar)</label><input className="form-input" value={basic.clubShort} onChange={e => setBasic(f => ({ ...f, clubShort:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Alt Başlık (navbar)</label><input className="form-input" value={basic.clubSub} onChange={e => setBasic(f => ({ ...f, clubSub:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">Slogan</label><input className="form-input" value={basic.slogan} onChange={e => setBasic(f => ({ ...f, slogan:e.target.value }))} /></div>
          <div className="form-group" style={{ gridColumn:'span 2' }}><label className="form-label">Footer Açıklaması</label><textarea className="form-input form-textarea" style={{ height:80 }} value={basic.footerAbout} onChange={e => setBasic(f => ({ ...f, footerAbout:e.target.value }))} /></div>
        </div>
        <div>
          <label className="form-label">🎨 Renk Teması</label>
          <div style={{ display:'flex', gap:16, flexWrap:'wrap', marginTop:8 }}>
            {[['Ana Yeşil','colorGreen'],['Koyu Yeşil','colorDark'],['Açık Yeşil','colorLight']].map(([lbl, key]) => (
              <div key={key} style={{ display:'flex', alignItems:'center', gap:8 }}>
                <input type="color" value={basic[key]} onChange={e => setBasic(f => ({ ...f, [key]:e.target.value }))} style={{ width:36, height:36, border:'none', borderRadius:6, cursor:'pointer', padding:2 }} />
                <span style={{ fontSize:12, color:'var(--text-muted)' }}>{lbl}</span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* 2 — Slider */}
      <Section title="🎠 Ana Sayfa Slider">
        <div style={{ fontSize:12, color:'var(--text-muted)' }}>Resim eklenmezse animasyonlu yeşil arka plan gösterilir.</div>
        {slides.map((s, i) => (
          <div key={i} style={{ border:'1px solid var(--border)', borderRadius:10, overflow:'hidden', background:'#fafafa' }}>
            <div style={{ position:'relative', height: s.image ? 160 : 80, background:'linear-gradient(135deg,var(--green-dark),var(--green))', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden', cursor:'pointer' }}
              onClick={() => document.getElementById(`slide-upload-${i}`).click()}>
              {s.image ? <img src={s.image} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                : <div style={{ textAlign:'center', color:'rgba(255,255,255,.7)' }}><div style={{ fontSize:24 }}>📷</div><div style={{ fontSize:11 }}>Resim Ekle</div></div>}
              {s.image && <button onClick={e => { e.stopPropagation(); setSlideField(i,'image',null) }} style={{ position:'absolute', top:6, right:6, background:'rgba(0,0,0,.6)', color:'#fff', border:'none', borderRadius:'50%', width:24, height:24, fontSize:13, cursor:'pointer' }}>×</button>}
              <input id={`slide-upload-${i}`} type="file" accept="image/*" style={{ display:'none' }}
                onChange={async e => { const file = e.target.files[0]; if (!file) return; const c = await resizeImage(file,1200,800,.8); setSlideField(i,'image',c); e.target.value='' }} />
            </div>
            <div style={{ padding:'10px 12px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
              <div><div style={{ fontSize:10, color:'var(--text-muted)', fontWeight:600, marginBottom:2 }}>ETİKET</div><input className="form-input" style={inputSm} value={s.tag} onChange={e => setSlideField(i,'tag',e.target.value)} /></div>
              <div><div style={{ fontSize:10, color:'var(--text-muted)', fontWeight:600, marginBottom:2 }}>BUTON</div><input className="form-input" style={inputSm} value={s.btn} onChange={e => setSlideField(i,'btn',e.target.value)} /></div>
              <div style={{ gridColumn:'span 2' }}><div style={{ fontSize:10, color:'var(--text-muted)', fontWeight:600, marginBottom:2 }}>BAŞLIK</div><input className="form-input" style={inputSm} value={s.title} onChange={e => setSlideField(i,'title',e.target.value)} /></div>
              <div style={{ gridColumn:'span 2' }}><div style={{ fontSize:10, color:'var(--text-muted)', fontWeight:600, marginBottom:2 }}>ALT BAŞLIK</div><input className="form-input" style={inputSm} value={s.sub} onChange={e => setSlideField(i,'sub',e.target.value)} /></div>
            </div>
            <div style={{ padding:'0 12px 10px', display:'flex', justifyContent:'flex-end' }}>
              <button onClick={() => removeSlide(i)} style={{ fontSize:11, color:'#c00', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>Slaytı Sil</button>
            </div>
          </div>
        ))}
        <button className="btn" style={{ border:'1px dashed var(--border)', color:'var(--green)', fontWeight:700 }} onClick={addSlide}>+ Slayt Ekle</button>
      </Section>

      {/* 3 — İstatistikler */}
      <Section title="📊 İstatistikler">
        {stats.map((s, i) => (
          <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 80px 60px', gap:8, alignItems:'end' }}>
            <div className="form-group" style={{ margin:0 }}><label className="form-label" style={{ fontSize:11 }}>Etiket</label><input className="form-input" style={inputSm} value={s.label} onChange={e => setStat(i,'label',e.target.value)} /></div>
            <div className="form-group" style={{ margin:0 }}><label className="form-label" style={{ fontSize:11 }}>Değer</label><input className="form-input" style={inputSm} type="number" value={s.value} onChange={e => setStat(i,'value',Number(e.target.value))} /></div>
            <div className="form-group" style={{ margin:0 }}><label className="form-label" style={{ fontSize:11 }}>Sonek</label><input className="form-input" style={inputSm} value={s.suffix} onChange={e => setStat(i,'suffix',e.target.value)} /></div>
          </div>
        ))}
      </Section>

      {/* 4 — Akan Yazı */}
      <Section title="📢 Akan Yazı (Ticker)">
        <div style={{ fontSize:12, color:'var(--text-muted)' }}>Her satır ayrı bir mesaj. Emoji ekleyebilirsiniz.</div>
        <textarea className="form-input form-textarea" style={{ height:120, fontSize:13 }} value={ticker} onChange={e => setTicker(e.target.value)} />
      </Section>

      {/* 5 — İletişim */}
      <Section title="📞 İletişim Bilgileri">
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          <div className="form-group"><label className="form-label">📍 Adres</label><input className="form-input" value={ctc.address||''} onChange={e => setCtc(f => ({ ...f, address:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">📞 Telefon</label><input className="form-input" value={ctc.phone||''} onChange={e => setCtc(f => ({ ...f, phone:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">📞 Telefon 2</label><input className="form-input" value={ctc.phone2||''} onChange={e => setCtc(f => ({ ...f, phone2:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">✉️ E-posta</label><input className="form-input" value={ctc.email||''} onChange={e => setCtc(f => ({ ...f, email:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">⏰ Çalışma Saatleri</label><input className="form-input" value={ctc.hours||''} onChange={e => setCtc(f => ({ ...f, hours:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">📸 Instagram (kullanıcı adı)</label><input className="form-input" value={ctc.instagram||''} onChange={e => setCtc(f => ({ ...f, instagram:e.target.value }))} placeholder="uskudaranadolusk" /></div>
          <div className="form-group"><label className="form-label">𝕏 Twitter/X (kullanıcı adı)</label><input className="form-input" value={ctc.twitter||''} onChange={e => setCtc(f => ({ ...f, twitter:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">📘 Facebook (kullanıcı adı)</label><input className="form-input" value={ctc.facebook||''} onChange={e => setCtc(f => ({ ...f, facebook:e.target.value }))} /></div>
          <div className="form-group"><label className="form-label">▶️ YouTube (kanal adı)</label><input className="form-input" value={ctc.youtube||''} onChange={e => setCtc(f => ({ ...f, youtube:e.target.value }))} placeholder="uskudaranadolusporkulubu5591" /></div>
          <div className="form-group" style={{ gridColumn:'span 2' }}><label className="form-label">🗺️ Harita Embed Kodu (iframe src)</label><input className="form-input" value={ctc.mapEmbed||''} onChange={e => setCtc(f => ({ ...f, mapEmbed:e.target.value }))} placeholder="https://maps.google.com/maps?..." /></div>
          <div className="form-group" style={{ gridColumn:'span 2' }}><label className="form-label">Hakkında Metni</label><textarea className="form-input form-textarea" style={{ height:80 }} value={ctc.about||''} onChange={e => setCtc(f => ({ ...f, about:e.target.value }))} /></div>
        </div>
      </Section>

      {/* 6 — Branş Ayarları */}
      <Section title="⚽ Branş Ayarları">
        {BRANCH_IDS.map(id => (
          <div key={id} style={{ border:'1px solid var(--border)', borderRadius:10, padding:16, marginBottom:8 }}>
            <div style={{ fontWeight:800, fontSize:14, color:'var(--green)', marginBottom:12 }}>{BRANCH_NAMES[id]}</div>
            <div style={{ display:'grid', gap:10 }}>
              <div className="form-group" style={{ margin:0 }}><label className="form-label">Açıklama</label><textarea className="form-input form-textarea" style={{ height:70 }} value={branches[id]?.desc||''} onChange={e => setBranchField(id,'desc',e.target.value)} /></div>
              <div className="form-group" style={{ margin:0 }}><label className="form-label">Antrenman Saatleri</label><input className="form-input" value={branches[id]?.schedule||''} onChange={e => setBranchField(id,'schedule',e.target.value)} /></div>
              <div>
                <label className="form-label">Başarılar</label>
                {(branches[id]?.achievements||[]).map((a, i) => (
                  <div key={i} style={{ display:'flex', gap:6, marginBottom:6 }}>
                    <input className="form-input" style={{ ...inputSm, flex:1 }} value={a} onChange={e => setBranchListItem(id,'achievements',i,e.target.value)} />
                    <button onClick={() => removeBranchListItem(id,'achievements',i)} style={{ background:'#fee2e2', border:'none', borderRadius:6, padding:'4px 10px', color:'#c00', cursor:'pointer', fontWeight:700 }}>×</button>
                  </div>
                ))}
                <button onClick={() => addBranchListItem(id,'achievements')} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'4px 12px', cursor:'pointer', fontWeight:700 }}>+ Başarı Ekle</button>
              </div>
              <div>
                <label className="form-label">Takım Listesi</label>
                {(branches[id]?.teams||[]).map((t, i) => (
                  <div key={i} style={{ display:'flex', gap:6, marginBottom:6 }}>
                    <input className="form-input" style={{ ...inputSm, flex:1 }} value={t} onChange={e => setBranchListItem(id,'teams',i,e.target.value)} />
                    <button onClick={() => removeBranchListItem(id,'teams',i)} style={{ background:'#fee2e2', border:'none', borderRadius:6, padding:'4px 10px', color:'#c00', cursor:'pointer', fontWeight:700 }}>×</button>
                  </div>
                ))}
                <button onClick={() => addBranchListItem(id,'teams')} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'4px 12px', cursor:'pointer', fontWeight:700 }}>+ Takım Ekle</button>
              </div>
            </div>
          </div>
        ))}
      </Section>

      {/* 7 — Hakkımızda */}
      <Section title="🏛️ Hakkımızda Sayfası">
        <div className="form-group"><label className="form-label">Misyon</label><textarea className="form-input form-textarea" style={{ height:80 }} value={about.mission||''} onChange={e => setAboutField('mission',e.target.value)} /></div>
        <div className="form-group"><label className="form-label">Vizyon</label><textarea className="form-input form-textarea" style={{ height:80 }} value={about.vision||''} onChange={e => setAboutField('vision',e.target.value)} /></div>

        <div>
          <label className="form-label">📅 Tarihçe (Milestones)</label>
          {(about.milestones||[]).map((m, i) => (
            <div key={i} style={{ border:'1px solid var(--border)', borderRadius:8, padding:12, marginBottom:8 }}>
              <div style={{ display:'grid', gridTemplateColumns:'80px 1fr auto', gap:8, marginBottom:8 }}>
                <input className="form-input" style={inputSm} placeholder="Yıl" value={m.year} onChange={e => setMilestone(i,'year',e.target.value)} />
                <input className="form-input" style={inputSm} placeholder="Başlık" value={m.title} onChange={e => setMilestone(i,'title',e.target.value)} />
                <button onClick={() => removeMilestone(i)} style={{ background:'#fee2e2', border:'none', borderRadius:6, padding:'4px 10px', color:'#c00', cursor:'pointer', fontWeight:700 }}>×</button>
              </div>
              <textarea className="form-input form-textarea" style={{ height:60, fontSize:12 }} placeholder="Açıklama" value={m.desc} onChange={e => setMilestone(i,'desc',e.target.value)} />
            </div>
          ))}
          <button onClick={addMilestone} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'5px 14px', cursor:'pointer', fontWeight:700 }}>+ Dönem Ekle</button>
        </div>

        <div>
          <label className="form-label">💡 Değerlerimiz</label>
          {(about.values||[]).map((v, i) => (
            <div key={i} style={{ display:'grid', gridTemplateColumns:'50px 1fr 1fr auto', gap:8, marginBottom:8, alignItems:'end' }}>
              <input className="form-input" style={inputSm} placeholder="İkon" value={v.icon} onChange={e => setValue(i,'icon',e.target.value)} />
              <input className="form-input" style={inputSm} placeholder="Başlık" value={v.title} onChange={e => setValue(i,'title',e.target.value)} />
              <input className="form-input" style={inputSm} placeholder="Açıklama" value={v.desc} onChange={e => setValue(i,'desc',e.target.value)} />
              <button onClick={() => removeValue(i)} style={{ background:'#fee2e2', border:'none', borderRadius:6, padding:'6px 10px', color:'#c00', cursor:'pointer', fontWeight:700 }}>×</button>
            </div>
          ))}
          <button onClick={addValue} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'5px 14px', cursor:'pointer', fontWeight:700 }}>+ Değer Ekle</button>
        </div>

        <div>
          <label className="form-label">👔 Yönetim Kurulu</label>
          {(about.board||[]).map((b, i) => (
            <div key={i} style={{ border:'1px solid var(--border)', borderRadius:8, padding:12, marginBottom:8 }}>
              <div style={{ display:'grid', gridTemplateColumns:'100px 1fr', gap:12, marginBottom:8 }}>
                <ImageUpload value={b.image} onChange={v => setBoard(i,'image',v)} label="Fotoğraf" square />
                <div style={{ display:'grid', gap:8 }}>
                  <input className="form-input" style={inputSm} placeholder="Ad Soyad" value={b.name} onChange={e => setBoard(i,'name',e.target.value)} />
                  <input className="form-input" style={inputSm} placeholder="Unvan" value={b.title} onChange={e => setBoard(i,'title',e.target.value)} />
                  <input className="form-input" style={inputSm} placeholder="İkon (emoji)" value={b.icon} onChange={e => setBoard(i,'icon',e.target.value)} />
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
                <input className="form-input" style={inputSm} placeholder="E-posta" value={b.email||''} onChange={e => setBoard(i,'email',e.target.value)} />
                <input className="form-input" style={inputSm} placeholder="Telefon" value={b.phone||''} onChange={e => setBoard(i,'phone',e.target.value)} />
              </div>
              <textarea className="form-input form-textarea" style={{ height:70, fontSize:12, marginBottom:8 }} placeholder="Biyografi (opsiyonel)" value={b.bio||''} onChange={e => setBoard(i,'bio',e.target.value)} />
              <button onClick={() => removeBoard(i)} style={{ fontSize:12, color:'#c00', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>Sil</button>
            </div>
          ))}
          <button onClick={addBoard} style={{ fontSize:12, color:'var(--green)', background:'none', border:'1px dashed var(--green)', borderRadius:6, padding:'5px 14px', cursor:'pointer', fontWeight:700 }}>+ Yönetici Ekle</button>
        </div>
      </Section>

      <div style={{ marginTop:24, textAlign:'right' }}>
        <button className="btn btn-primary" style={{ padding:'12px 32px', fontSize:15 }} onClick={saveAll}>💾 Tümünü Kaydet</button>
      </div>
    </div>
  )
}

// ── FİKSTÜR ──────────────────────────────────────────────────────────────────
function FixturesTab() {
  const { fixtures, addFixture, updateFixture, deleteFixture } = useStore()
  const toast = useToast()
  const ask = useConfirm()
  const empty = { branch: 'Futbol', homeTeam: 'Üsküdar Anadolu SK', awayTeam: '', date: new Date().toISOString().slice(0,10), time: '', location: '', competition: '', result: '', status: 'upcoming' }
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)

  const openNew  = () => { setForm(empty); setEditing('new') }
  const openEdit = (f) => { setForm({ ...f }); setEditing(f.id) }
  const cancel   = () => setEditing(null)
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const save = () => {
    if (!form.awayTeam.trim()) { toast('Rakip takım zorunlu', 'error'); return }
    if (editing === 'new') addFixture(form); else updateFixture(editing, form)
    toast(editing === 'new' ? 'Maç eklendi ✓' : 'Güncellendi ✓')
    cancel()
  }

  const sorted = [...fixtures].sort((a, b) => new Date(b.date) - new Date(a.date))

  const inputSm = { padding: '7px 10px', fontSize: 13 }

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
        <h2 style={{ margin:0, fontWeight:900, fontSize:20 }}>📅 Fikstür</h2>
        <button className="btn btn-primary btn-ripple" onClick={openNew}>+ Maç Ekle</button>
      </div>

      {editing && (
        <div style={{ background:'var(--gray-bg)', borderRadius:12, padding:20, marginBottom:24, border:'1px solid var(--border)' }}>
          <h3 style={{ margin:'0 0 16px', fontWeight:800 }}>{editing === 'new' ? 'Yeni Maç' : 'Maçı Düzenle'}</h3>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Branş</label>
              <select className="form-input" style={inputSm} value={form.branch} onChange={e => set('branch', e.target.value)}>
                {BRANCHES.map(b => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Durum</label>
              <select className="form-input" style={inputSm} value={form.status} onChange={e => set('status', e.target.value)}>
                <option value="upcoming">Yaklaşan</option>
                <option value="played">Oynandı</option>
                <option value="cancelled">İptal</option>
              </select>
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Ev Sahibi Takım</label>
              <input className="form-input" style={inputSm} value={form.homeTeam} onChange={e => set('homeTeam', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Deplasman Takımı</label>
              <input className="form-input" style={inputSm} value={form.awayTeam} onChange={e => set('awayTeam', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Tarih</label>
              <input className="form-input" style={inputSm} type="date" value={form.date} onChange={e => set('date', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Saat</label>
              <input className="form-input" style={inputSm} type="time" value={form.time} onChange={e => set('time', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Yer / Stat</label>
              <input className="form-input" style={inputSm} value={form.location} onChange={e => set('location', e.target.value)} />
            </div>
            <div className="form-group" style={{ margin:0 }}>
              <label className="form-label">Müsabaka / Lig</label>
              <input className="form-input" style={inputSm} value={form.competition} onChange={e => set('competition', e.target.value)} />
            </div>
            {form.status === 'played' && (
              <div className="form-group" style={{ margin:0, gridColumn:'span 2' }}>
                <label className="form-label">Skor (örn: 2-1)</label>
                <input className="form-input" style={inputSm} value={form.result} onChange={e => set('result', e.target.value)} placeholder="2-1" />
              </div>
            )}
          </div>
          <div style={{ display:'flex', gap:10, marginTop:16, justifyContent:'flex-end' }}>
            <button className="btn" style={{ border:'1px solid var(--border)' }} onClick={cancel}>İptal</button>
            <button className="btn btn-primary btn-ripple" onClick={save}>Kaydet</button>
          </div>
        </div>
      )}

      {sorted.length === 0 && (
        <div style={{ textAlign:'center', padding:'40px 20px', color:'var(--text-muted)' }}>
          <div style={{ fontSize:40, marginBottom:8 }}>📅</div>
          <p>Henüz maç eklenmemiş.</p>
        </div>
      )}

      <div className="panel-list">
        {sorted.map(f => (
          <div key={f.id} className="panel-row">
            <div className="panel-info">
              <div style={{ fontSize:11, color:'var(--green)', fontWeight:700, marginBottom:2 }}>{f.branch} · {f.competition}</div>
              <div style={{ fontWeight:800, fontSize:14 }}>{f.homeTeam} <span style={{ color:'var(--text-muted)', fontWeight:600 }}>vs</span> {f.awayTeam}</div>
              <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>{f.date} {f.time && `· ${f.time}`} {f.location && `· ${f.location}`}</div>
            </div>
            {f.result && <div style={{ fontWeight:900, fontSize:18, fontFamily:'var(--font-display)', color:'#1a1a1a', padding:'4px 12px', background:'#f0f0f0', borderRadius:8 }}>{f.result}</div>}
            <div style={{ fontSize:11, fontWeight:700, color: f.status === 'upcoming' ? 'var(--green)' : f.status === 'cancelled' ? '#c00' : '#555', background: f.status === 'upcoming' ? 'var(--green-pale)' : '#f0f0f0', padding:'3px 10px', borderRadius:20 }}>
              {f.status === 'upcoming' ? 'Yaklaşan' : f.status === 'played' ? 'Oynandı' : 'İptal'}
            </div>
            <div className="panel-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => openEdit(f)}>Düzenle</button>
              <button className="btn btn-delete btn-sm" onClick={async () => { if (await ask({ title:'Bu maç silinsin mi?', name:`${f.homeTeam} - ${f.awayTeam} (${f.date})` })) { deleteFixture(f.id); toast('Silindi') } }}>🗑 Sil</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── ANA PANEL ────────────────────────────────────────────────────────────────
export default function Admin() {
  const { isAdmin, ready, logout, currentUser } = useAuth()
  const { settings } = useSite()
  const navigate = useNavigate()
  const [tab, setTab] = useState('news')

  if (!ready) return <div style={{ minHeight:'60vh', display:'flex', alignItems:'center', justifyContent:'center', color:'var(--text-muted)' }}>Yükleniyor…</div>

  if (!isAdmin) return (
    <div style={{ minHeight:'60vh', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:16 }}>🔒</div>
        <div style={{ fontWeight:700, fontSize:18, marginBottom:8 }}>Yetkisiz Erişim</div>
        <div style={{ color:'var(--text-muted)', marginBottom:20 }}>Bu sayfaya erişmek için admin hesabıyla giriş yapın.</div>
        <button className="btn btn-primary" onClick={() => navigate('/giris')}>Giriş Yap</button>
      </div>
    </div>
  )

  return (
    <ConfirmProvider>
    <div className="panel">
      {/* Panel başlığı */}
      <div className="panel-top">
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          {settings.logo
            ? <img src={settings.logo} alt="logo" style={{ width:36, height:36, borderRadius:'50%', objectFit:'cover', border:'2px solid rgba(255,255,255,.4)' }} />
            : <div style={{ width:36, height:36, background:'rgba(255,255,255,.15)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18 }}>⚽</div>
          }
          <div>
            <div style={{ fontWeight:900, fontSize:16 }}>Yönetim Paneli</div>
            <div className="panel-user" style={{ fontSize:11 }}>{settings.clubName}</div>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <span className="panel-user">👋 {currentUser?.name}</span>
          <button onClick={() => navigate('/')} style={{ background:'rgba(255,255,255,.12)', border:'none', color:'#fff', padding:'6px 14px', borderRadius:8, cursor:'pointer', fontSize:13 }}>Siteye Git</button>
          <button onClick={() => { logout(); navigate('/') }} style={{ background:'rgba(255,255,255,.12)', border:'none', color:'#fff', padding:'6px 14px', borderRadius:8, cursor:'pointer', fontSize:13 }}>Çıkış</button>
        </div>
      </div>

      <div className="panel-body">
        {/* Sekmeler */}
        <div className="panel-tabs">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding:'10px 18px', borderRadius:8, border:'none', cursor:'pointer', fontWeight:600, fontSize:13,
                background: tab === t.id ? 'var(--green)' : '#fff',
                color: tab === t.id ? '#fff' : 'var(--text)',
                boxShadow:'0 1px 4px rgba(0,0,0,.08)', transition:'all .15s' }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Panel içerik */}
        <div className="panel-card">
          {tab === 'news'     && <NewsTab />}
          {tab === 'fixtures' && <FixturesTab />}
          {tab === 'products' && <ProductsTab />}
          {tab === 'players'  && <PlayersTab />}
          {tab === 'members'  && <MembersTab />}
          {tab === 'site'     && <SiteTab />}
        </div>
      </div>
    </div>
    </ConfirmProvider>
  )
}
