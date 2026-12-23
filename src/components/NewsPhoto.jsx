import React from 'react'

// Fotoğrafın tamamını gösterir (kırpmaz); kenarda kalan boşluğu aynı fotoğrafın bulanık haliyle doldurur
export default function NewsPhoto({ src, alt = '', className = '', style }) {
  return (
    <div className={`news-photo ${className}`} style={style}>
      <img src={src} alt="" aria-hidden="true" className="news-photo-blur" />
      <img src={src} alt={alt} className="news-photo-main" />
    </div>
  )
}
