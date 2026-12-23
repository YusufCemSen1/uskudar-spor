import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import { EMPTY_APPLICATION, applicationError, sendApplication } from '../lib/applications'

// Üyelik başvurusu formunun ortak durumu (Üye Ol ve Üyelik sayfaları)
export function useApplication() {
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY_APPLICATION)
  const [sending, setSending] = useState(false)
  const field = (key) => ({ value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })

  const submit = async (e) => {
    e?.preventDefault()
    if (sending) return
    const error = applicationError(form)
    if (error) { toast(error, 'error'); return }
    setSending(true)
    try {
      await sendApplication(form)
      navigate('/basvuru-basarili')
    } catch {
      toast('Başvurunuz gönderilemedi. Bilgileriniz duruyor, lütfen tekrar deneyin.', 'error')
      setSending(false)
    }
  }
  return { field, submit, sending }
}
