import React, { useState } from 'react'
import { useStore } from '../context/StoreContext'
import { useApplication } from '../hooks/useApplication'
import TrapField from '../components/TrapField'
import { BRANCHES } from '../lib/applications'

const STEPS = [
  { num: '01', icon: '📝', title: 'Online Başvuru', desc: 'Aşağıdaki formu doldurup gönderin.' },
  { num: '02', icon: '🔍', title: 'İnceleme', desc: 'Başvurunuz Yönetim Kurulu tarafından 5-10 iş günü içinde değerlendirilir.' },
  { num: '03', icon: '📩', title: 'Bildirim', desc: 'Onay veya ret kararı e-posta ve telefon ile bildirilir.' },
  { num: '04', icon: '💳', title: 'Aidat Ödemesi', desc: 'Onay sonrası 30 gün içinde giriş ve ilk ay aidatınızı ödeyin, üyeliğiniz aktif olur.' },
]

const FAQS = [
  { q: 'Başvuru ne kadar sürede sonuçlanır?', a: 'Başvurular Yönetim Kurulu toplantısında değerlendirilir. Ortalama 5-10 iş günü içinde sonuç bildirilir.' },
  { q: 'Belgeleri fiziksel olarak teslim etmem gerekiyor mu?', a: 'Evet. Ön başvuruyu online yaparsınız, onaydan sonra belgelerinizi kulüp merkezine teslim edersiniz. Site üzerinden belge istemiyoruz.' },
  { q: 'Üyeliği dondurabilir miyim?', a: 'Evet, haklı gerekçeler (sağlık, yurt dışı vb.) ile üyeliğinizi en fazla 6 ay dondurabilirsiniz.' },
  { q: 'Farklı branşa geçiş yapabilir miyim?', a: 'Standart üyelikte yılda bir kez branş değişikliği yapabilirsiniz. Aile paketinde tüm branşlara erişim serbesttir.' },
  { q: 'Üyelik iptali nasıl yapılır?', a: 'Yazılı dilekçe ile kulüp merkezine başvurarak üyeliğinizi iptal ettirebilirsiniz. İptal işlemi 30 gün içinde tamamlanır.' },
]

export default function Membership() {
  const { contact } = useStore()
  const { field, submit, sending, trapRef } = useApplication()
  const [activeTab, setActiveTab] = useState('apply')
  const [openFaq, setOpenFaq] = useState(null)
  const tel = (contact.phone || '').replace(/\D/g, '')

  const TABS = [
    { key:'apply', label:'📝 Online Başvuru' },
    { key:'faq',   label:'❓ Sık Sorulan Sorular' },
  ]

  return (
    <div style={{ background: 'var(--gray-bg)', minHeight: '100vh' }}>
      <div className="page-header" style={{ padding: '48px 20px' }}>
        <div style={{ position:'relative', zIndex:1 }}>
          <div style={{ fontSize:12, fontWeight:800, color:'rgba(255,255,255,.7)', letterSpacing:3, marginBottom:8 }} className="anim-trackIn">KULÜBE KATIL</div>
          <h1 className="anim-trackIn delay-1" style={{ fontSize: 32 }}>🎽 Üyelik İşlemleri</h1>
          <p className="anim-trackIn delay-2" style={{ marginTop: 8, fontSize: 15 }}>Üsküdar Anadolu Spor Kulübü ailesine katılın</p>
        </div>
      </div>

      {/* Başvuru süreci */}
      <div style={{ background: 'var(--green-dark)', padding: '32px 20px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ color: 'rgba(255,255,255,.7)', fontSize: 12, fontWeight: 800, letterSpacing: 2, marginBottom: 20, textTransform: 'uppercase' }}>Başvuru Süreci</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 12 }}>
            {STEPS.map((s, i) => (
              <div key={s.num} className="anim-trackIn hover-lift" style={{ padding: '0 20px 0 0', position: 'relative', animationDelay: `${i*.1}s` }}>
                {i < 3 && <div style={{ position: 'absolute', top: 22, right: 0, width: '100%', height: 2, background: 'rgba(255,255,255,.15)' }} />}
                <div className="anim-jerseyPop" style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,.1)', border: '2px solid rgba(255,255,255,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, marginBottom: 12, animationDelay: `${i*.1+.2}s` }}>{s.icon}</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', fontWeight: 800, marginBottom: 4 }}>ADIM {s.num}</div>
                <div style={{ color: '#fff', fontWeight: 800, fontSize: 14, marginBottom: 5 }}>{s.title}</div>
                <div style={{ color: 'rgba(255,255,255,.65)', fontSize: 12, lineHeight: 1.6 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 20px' }}>
        {/* Sekmeler */}
        <div className="anim-trackIn" style={{ display: 'flex', gap: 6, marginBottom: 28, flexWrap: 'wrap' }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              style={{ flex: '1 1 120px', padding: '12px 8px', background: activeTab===t.key?'var(--green)':'#fff', color: activeTab===t.key?'#fff':'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer', transition: 'all .2s' }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* BAŞVURU FORMU */}
        {activeTab === 'apply' && (
          <form onSubmit={submit} noValidate style={{ background: '#fff', borderRadius: 10, padding: 28, border: '1px solid var(--border)', maxWidth: 720, margin: '0 auto' }}>
            <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--green-dark)', marginBottom: 20 }}>Üyelik başvurusu</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14 }}>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label" htmlFor="u-ad">Ad Soyad *</label>
                <input id="u-ad" className="form-input" autoComplete="name" maxLength={80} {...field('name')} placeholder="Adınız Soyadınız" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="u-telefon">Telefon *</label>
                <input id="u-telefon" className="form-input" type="tel" autoComplete="tel" maxLength={20} {...field('phone')} placeholder="0 5XX XXX XX XX" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="u-eposta">E-posta *</label>
                <input id="u-eposta" className="form-input" type="email" autoComplete="email" maxLength={120} {...field('email')} placeholder="ornek@mail.com" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="u-brans">Branş</label>
                <select id="u-brans" className="form-select" {...field('branch')}>{BRANCHES.map(b => <option key={b}>{b}</option>)}</select>
              </div>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label" htmlFor="u-not">Not (isteğe bağlı)</label>
                <textarea id="u-not" className="form-input form-textarea" style={{ height: 80 }} maxLength={500} {...field('note')} placeholder="Eklemek istedikleriniz" />
              </div>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: '6px 0 18px' }}>
              TC kimlik numarası, kimlik fotoğrafı veya sağlık belgesi göndermeyin. Gerekli belgeleri başvurunuz onaylandıktan sonra kulüp merkezinde teslim alırız.
            </p>
            <TrapField ref={trapRef} />
            <button type="submit" className="btn btn-primary btn-ripple" style={{ minWidth: 200, height: 46, justifyContent: 'center', fontSize: 15 }} disabled={sending}>{sending ? 'Gönderiliyor…' : 'Başvuruyu Gönder'}</button>
          </form>
        )}

        {/* SSS */}
        {activeTab === 'faq' && (
          <div className="anim-ballIn" style={{ maxWidth: 720, margin: '0 auto' }}>
            <div style={{ fontWeight: 900, fontSize: 20, marginBottom: 20, color: 'var(--green-dark)' }}>Sık Sorulan Sorular</div>
            {FAQS.map((item, i) => (
              <div key={i} style={{ background: '#fff', borderRadius: 8, marginBottom: 10, border: '1px solid var(--border)', overflow: 'hidden' }}>
                <button onClick={() => setOpenFaq(openFaq===i?null:i)}
                  style={{ width:'100%', padding:'16px 20px', background:'none', border:'none', display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer', textAlign:'left' }}>
                  <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{item.q}</span>
                  <span style={{ fontSize: 18, color: 'var(--green)', flexShrink:0, marginLeft:12, transform: openFaq===i?'rotate(180deg)':'rotate(0)', transition:'transform .2s' }}>▾</span>
                </button>
                {openFaq === i && (
                  <div style={{ padding: '0 20px 16px', fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.8, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                    {item.a}
                  </div>
                )}
              </div>
            ))}

            <div style={{ background: 'var(--green-dark)', borderRadius: 10, padding: 24, marginTop: 24, textAlign:'center' }}>
              <div style={{ color:'#fff', fontWeight:800, fontSize:16, marginBottom:8 }}>Sorunuz mu var?</div>
              <p style={{ color:'rgba(255,255,255,.75)', fontSize:13, marginBottom:16 }}>Üyelik hakkında daha fazla bilgi almak için bize ulaşın.</p>
              <div style={{ display:'flex', gap:10, justifyContent:'center', flexWrap:'wrap' }}>
                {tel.length >= 10 && <a href={`tel:${tel}`} className="btn btn-yellow" style={{ textDecoration:'none' }}>📞 {contact.phone}</a>}
                <button className="btn btn-outline" onClick={()=>setActiveTab('apply')}>📝 Başvur</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
