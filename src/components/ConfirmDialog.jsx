import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

const ConfirmContext = createContext(() => Promise.resolve(false))

// Kullanım: const ask = useConfirm();  if (await ask({ title: 'Haber silinsin mi?', name: haber.title })) ...
export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }) {
  const [question, setQuestion] = useState(null)
  const ask = useCallback((q) => new Promise(resolve => setQuestion({ ...q, resolve })), [])
  const answer = (value) => { question.resolve(value); setQuestion(null) }

  useEffect(() => {
    if (!question) return
    const onKey = (e) => { if (e.key === 'Escape') answer(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question])

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {question && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && answer(false)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="onay-baslik" style={{ maxWidth: 420 }}>
            <div id="onay-baslik" className="modal-title">{question.title}</div>
            {question.name && <div className="confirm-name">{question.image && <img src={question.image} alt="" />}<span>{question.name}</span></div>}
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: '12px 0 20px' }}>{question.text || 'Bu işlem geri alınamaz.'}</p>
            <div className="confirm-actions">
              <button className="btn btn-cancel" autoFocus onClick={() => answer(false)}>Vazgeç</button>
              <button className="btn btn-danger" onClick={() => answer(true)}>{question.confirm || 'Evet, sil'}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}
