import { createTransport } from 'nodemailer'

/** hesap: müşteri silinince bekleyen e-postası da silinsin diye. gun: gönderilemezse kaç gün denensin. */
export interface Posta { kime: string; konu: string; metin: string; hesap?: string; gun?: number }
/** hata: son gönderim olmadıysa nedeni. tekil: sunucu çalışıyor, yalnızca o e-postayı kabul etmedi. */
export interface Postaci { readonly acik: boolean; readonly hata?: string; readonly tekil?: boolean; gonder(p: Posta): Promise<boolean> }

/** Hatanın panelde okunacak hali; sonunda sunucunun kendi iletisi durur. */
function nedeni(e: Error & { code?: string; command?: string }) {
  const m = e.message, aciklama = e.code === 'EAUTH' ? 'Kullanıcı adı veya şifre kabul edilmedi.' : /ENOTFOUND|EAI_AGAIN/.test(m) || e.code === 'EDNS' ? 'Sunucu adresi bulunamadı.'
    : /certificate|altnames/i.test(m) ? 'Sunucunun güvenlik sertifikası bu adresle uyuşmuyor ya da geçersiz.' : e.code === 'ETLS' || /wrong version number/.test(m) ? 'Şifreli bağlantı kurulamadı. Port 465 ya da 587 olmalı.'
    : /RCPT/.test(e.command ?? '') ? 'Sunucu alıcı adresini kabul etmedi.' : /MAIL/.test(e.command ?? '') ? 'Sunucu gönderen adresini kabul etmedi.' : ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET'].includes(e.code ?? '') ? 'Sunucuya bağlanılamadı. Adresi, portu ve güvenlik duvarını kontrol edin.' : ''
  return `${aciklama} ${aciklama ? `(${m})` : m}`.trim().slice(0, 400)
}

/** Kullanıcının kendi posta sunucusundan gönderir. SMTP_SUNUCU yazılmamışsa kapalıdır; site yine çalışır, hesapları ekip onaylar. */
export function postaci(o: NodeJS.ProcessEnv): Postaci {
  if (!o.SMTP_SUNUCU) return { acik: false, gonder: async () => false }
  const port = Number(o.SMTP_PORT || 587), yerel = o.SMTP_YEREL === '1'
  const tasiyici = createTransport({ host: o.SMTP_SUNUCU, port, secure: port === 465, requireTLS: port !== 465 && !yerel, ...(yerel && { tls: { rejectUnauthorized: false } }), connectionTimeout: 15_000, socketTimeout: 30_000, ...(o.SMTP_KULLANICI && { auth: { user: o.SMTP_KULLANICI, pass: o.SMTP_SIFRE ?? '' } }) })
  const kimden = { name: 'İhracat Ofisim', address: o.SMTP_GONDEREN || o.SMTP_KULLANICI || 'info@ihracatofisim.com' }
  let hata = '', tekil = false
  return {
    acik: true,
    get hata() { return hata },
    get tekil() { return tekil },
    async gonder({ kime, konu, metin }) {
      try { await tasiyici.sendMail({ from: kimden, to: { name: '', address: kime }, subject: konu, text: `${metin}\n\nİhracat Ofisim\nhttps://ihracatofisim.com\n` }); hata = ''; return true } catch (e) { hata = nedeni(e as Error); tekil = (e as { code?: string }).code === 'EMESSAGE' || /RCPT/.test((e as { command?: string }).command ?? ''); console.error('E-posta gönderilemedi:', hata); return false }
    },
  }
}
