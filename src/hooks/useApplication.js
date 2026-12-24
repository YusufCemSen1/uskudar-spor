import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { useStore } from '../context/StoreContext'
import { EMPTY_APPLICATION, applicationError, sendApplication } from '../lib/applications'

const MIN_FILL_TIME = 3000 // bir insan formu bundan kısa sürede dolduramaz

// Üyelik başvurusu formunun ortak durumu (Üye Ol ve Üyelik sayfaları)
export function useApplication() {
  const toast = useToast()
  const navigate = useNavigate()
  const { contact } = useStore()
  const [form, setForm] = useState(EMPTY_APPLICATION)
  const [sending, setSending] = useState(false)
  const openedAt = useRef(performance.now())
  const trapRef = useRef(null)
  const field = (key) => ({ value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })
  const orCall = contact?.phone ? ` veya ${contact.phone} numarasını arayın` : ''

  const submit = async (e) => {
    e?.preventDefault()
    if (sending) return
    const error = applicationError(form)
    if (error) { toast(error, 'error'); return }
    if (performance.now() - openedAt.current < MIN_FILL_TIME) { toast('Birkaç saniye bekleyip tekrar gönderin.', 'error'); return }
    if (trapRef.current?.value) { toast(`Başvurunuz gönderilemedi. Sayfayı yenileyip tekrar deneyin${orCall}.`, 'error'); return }
    setSending(true)
    try {
      await sendApplication(form)
      navigate('/basvuru-basarili')
    } catch (err) {
      toast(err?.code === 'busy'
        ? `Şu anda çok fazla başvuru geliyor. Bir saat sonra tekrar deneyin${orCall}.`
        : 'Başvurunuz gönderilemedi. Bilgileriniz duruyor, lütfen tekrar deneyin.', 'error')
      setSending(false)
    }
  }
  return { field, submit, sending, trapRef }
}
