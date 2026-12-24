import React, { forwardRef } from 'react'

// Botlar için tuzak alan: ziyaretçi görmez, formu otomatik dolduran bot doldurur
const TrapField = forwardRef((_, ref) => (
  <div aria-hidden="true" style={{ position: 'absolute', left: -9999, top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
    <label>Bu alanı boş bırakın<input ref={ref} type="text" name="ek_bilgi" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
  </div>
))
export default TrapField
