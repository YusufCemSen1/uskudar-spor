import React from 'react'
import { Link } from 'react-router-dom'
import { useShop } from '../context/ShopContext'
import { useStore } from '../context/StoreContext'

// Kart ödemesi güvenli hale gelene kadar ödeme sayfasının yerinde durur; kart bilgisi istemez
export default function PaymentsClosed() {
  const { cart, cartTotal, getItemPrice } = useShop()
  const { contact } = useStore()
  const tel = (contact.phone || '').replace(/\D/g, '')

  return (
    <div style={{ background: 'var(--gray-bg)', minHeight: '70vh', padding: '48px 16px 64px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', background: '#fff', border: '1px solid var(--border)', borderRadius: 14, padding: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, marginBottom: 10 }}>Online ödeme şu an kapalı</h1>
        <p style={{ fontSize: 14.5, lineHeight: 1.7, color: 'var(--text-muted)', marginBottom: 20 }}>
          Sipariş vermek için bizi arayabilir ya da iletişim sayfamızdan bize ulaşabilirsiniz. Sepetiniz bu cihazda saklanır.
        </p>
        {cart.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', marginBottom: 20 }}>
            {cart.map(i => (
              <div key={i.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                <span>{i.name}{i.selectedSize && `, ${i.selectedSize}`}{i.selectedColor && `, ${i.selectedColor}`} × {i.qty}</span>
                <strong style={{ whiteSpace: 'nowrap' }}>{getItemPrice(i) * i.qty} ₺</strong>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, fontWeight: 900 }}><span>Ürün toplamı</span><span>{cartTotal} ₺</span></div>
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {tel.length >= 10 && <a href={`tel:${tel}`} className="btn btn-primary" style={{ textDecoration: 'none' }}>📞 {contact.phone}</a>}
          <Link to="/iletisim" className="btn btn-secondary" style={{ textDecoration: 'none' }}>İletişim</Link>
          <Link to="/magaza" className="btn btn-cancel" style={{ textDecoration: 'none' }}>Mağazaya dön</Link>
        </div>
      </div>
    </div>
  )
}
