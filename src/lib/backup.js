// Sitenin bütün verisini tek dosyada indirir (yalnızca yönetici okuyabilir)
import { collection, doc, getDocFromServer, getDocsFromServer } from 'firebase/firestore'
import { db } from '../firebase'
import { withTimeout } from './newsStore'

const withoutPasswords = (d) => d && { ...d, items: (d.items || []).map(({ password, password2, ...rest }) => rest) }

export async function downloadBackup() {
  const [store, settings, accounts] = await withTimeout(Promise.all([
    getDocsFromServer(collection(db, 'store')),
    getDocFromServer(doc(db, 'site', 'settings')),
    getDocFromServer(doc(db, 'auth', 'users')),
  ]), 120000)

  const now = new Date()
  const backup = {
    site: 'Üsküdar Anadolu Spor Kulübü',
    tarih: now.toISOString(),
    veri: {
      store: Object.fromEntries(store.docs.map(d => [d.id, d.data()])),
      site: settings.exists() ? { settings: settings.data() } : {},
      auth: accounts.exists() ? { users: withoutPasswords(accounts.data()) } : {},
    },
  }
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `uskudar-anadolu-yedek-${day}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return blob.size
}
