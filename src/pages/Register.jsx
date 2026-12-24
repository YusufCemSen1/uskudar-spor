import React, { useState } from 'react'
import { useSite } from '../context/SiteContext'
import { useApplication } from '../hooks/useApplication'
import { BRANCHES } from '../lib/applications'
import TrapField from '../components/TrapField'

const DarkInput = ({ type='text', value, onChange, placeholder, children, style={}, ...rest }) => {
  const [focused, setFocused] = useState(false)
  return (
    <div style={{ position:'relative' }}>
      <input {...rest} type={type} value={value} onChange={onChange} placeholder={placeholder}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{ width:'100%', background:'rgba(255,255,255,.06)', border:`1px solid ${focused?'var(--green)':'var(--dark-border)'}`,
          borderRadius:10, padding:'12px 16px', color:'#fff', fontSize:13, outline:'none',
          transition:'border-color .2s', fontFamily:'var(--font-body)', ...style }} />
      {children}
    </div>
  )
}

const DarkSelect = ({ id, value, onChange, options }) => {
  const [focused, setFocused] = useState(false)
  return (
    <select id={id} value={value} onChange={onChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ width:'100%', background:'rgba(255,255,255,.06)', border:`1px solid ${focused?'var(--green)':'var(--dark-border)'}`,
        borderRadius:10, padding:'12px 16px', color:'#fff', fontSize:13, outline:'none',
        transition:'border-color .2s', fontFamily:'var(--font-body)', cursor:'pointer' }}>
      {options.map(o => <option key={o} value={o} style={{ background:'#1a2a1a' }}>{o}</option>)}
    </select>
  )
}

const Label = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} style={{ display:'block', fontSize:10, fontWeight:700, letterSpacing:2, color:'var(--dark-muted)', textTransform:'uppercase', marginBottom:7 }}>{children}</label>
)

export default function Register() {
  const { effectiveLogo } = useSite()
  const { field, submit, sending, trapRef } = useApplication()
  const [logoError, setLogoError] = useState(false)

  return (
    <div style={{ minHeight:'100vh', background:'var(--dark)', display:'flex', alignItems:'center', justifyContent:'center', padding:'40px 20px', position:'relative', overflow:'hidden', boxSizing:'border-box' }}>
      <div style={{ position:'absolute', top:'5%', right:'5%', width:300, height:300, borderRadius:'50%', background:'radial-gradient(circle, rgba(0,168,68,.12) 0%, transparent 70%)', pointerEvents:'none' }} />
      <div style={{ position:'absolute', bottom:'5%', left:'5%', width:260, height:260, borderRadius:'50%', background:'radial-gradient(circle, rgba(0,168,68,.08) 0%, transparent 70%)', pointerEvents:'none' }} />
      <div style={{ position:'absolute', inset:0, backgroundImage:'linear-gradient(rgba(255,255,255,.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.02) 1px, transparent 1px)', backgroundSize:'60px 60px', pointerEvents:'none' }} />

      <div style={{ position:'relative', zIndex:1, width:'100%', maxWidth:500 }}>
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{ display:'inline-flex', position:'relative', marginBottom:12 }}>
            {!logoError && effectiveLogo
              ? <img src={effectiveLogo} onError={() => setLogoError(true)} style={{ width:64, height:64, borderRadius:'50%', objectFit:'cover', border:'2px solid var(--green)' }} />
              : <div style={{ width:64, height:64, background:'var(--green)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:26 }}>🎽</div>
            }
            <div style={{ position:'absolute', inset:-4, borderRadius:'50%', border:'1px solid rgba(0,168,68,.25)', animation:'spin 10s linear infinite', pointerEvents:'none' }} />
          </div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:34, color:'#fff', letterSpacing:2, lineHeight:1 }}>ÜYE OL</div>
          <div style={{ fontSize:12, color:'var(--dark-muted)', marginTop:6 }}>Üsküdar Anadolu Spor Kulübü ailesine katıl</div>
        </div>

        <div style={{ background:'rgba(255,255,255,.04)', border:'1px solid var(--dark-border)', borderRadius:16, padding:'32px 28px', backdropFilter:'blur(16px)' }}>
          <form id="basvuru" onSubmit={submit} noValidate style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:14 }}>
            <div style={{ gridColumn:'1/-1' }}>
              <Label htmlFor="ad">Ad Soyad *</Label>
              <DarkInput id="ad" autoComplete="name" maxLength={80} {...field('name')} placeholder="Adınız Soyadınız" />
            </div>
            <div style={{ gridColumn:'1/-1' }}>
              <Label htmlFor="eposta">E-posta *</Label>
              <DarkInput id="eposta" type="email" autoComplete="email" maxLength={120} {...field('email')} placeholder="ornek@mail.com" />
            </div>
            <div>
              <Label htmlFor="telefon">Telefon *</Label>
              <DarkInput id="telefon" type="tel" autoComplete="tel" maxLength={20} {...field('phone')} placeholder="0 5XX XXX XX XX" />
            </div>
            <div>
              <Label htmlFor="brans">Branş</Label>
              <DarkSelect id="brans" {...field('branch')} options={BRANCHES} />
            </div>
            <TrapField ref={trapRef} />
          </form>

          <button type="submit" form="basvuru" disabled={sending}
            style={{ marginTop:20, width:'100%', background: sending ? 'var(--green-dark)' : 'var(--green)', border:'none', borderRadius:10, padding:'14px', color:'#fff', fontSize:14, fontWeight:700, cursor: sending ? 'default' : 'pointer', letterSpacing:.5, transition:'background .2s' }}
            onMouseOver={e => { if(!sending) e.currentTarget.style.background='var(--green-light)' }}
            onMouseOut={e => { if(!sending) e.currentTarget.style.background='var(--green)' }}>
            {sending ? 'Gönderiliyor…' : 'Başvuruyu Gönder →'}
          </button>

          <p style={{ fontSize:11, color:'var(--dark-muted)', marginTop:10, textAlign:'center', lineHeight:1.6 }}>
            Başvurunuzu yönetim kurulu değerlendirir, sonucu telefon veya e-posta ile bildiririz.
          </p>
        </div>
      </div>
    </div>
  )
}
