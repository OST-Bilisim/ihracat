import { createTransport } from 'nodemailer'

export interface Posta { kime: string; konu: string; metin: string }
/** hata: son gönderim olmadıysa nedeni. */
export interface Postaci { readonly acik: boolean; readonly hata?: string; gonder(p: Posta): Promise<boolean> }

/** Kullanıcının kendi posta sunucusundan gönderir. SMTP_SUNUCU yazılmamışsa kapalıdır; site yine çalışır, hesapları ekip onaylar. */
export function postaci(o: NodeJS.ProcessEnv): Postaci {
  if (!o.SMTP_SUNUCU) return { acik: false, gonder: async () => false }
  const port = Number(o.SMTP_PORT || 587), yerel = o.SMTP_YEREL === '1'
  const tasiyici = createTransport({ host: o.SMTP_SUNUCU, port, secure: port === 465, requireTLS: port !== 465 && !yerel, ...(yerel && { tls: { rejectUnauthorized: false } }), connectionTimeout: 15_000, socketTimeout: 30_000, ...(o.SMTP_KULLANICI && { auth: { user: o.SMTP_KULLANICI, pass: o.SMTP_SIFRE ?? '' } }) })
  const kimden = { name: 'İhracat Ofisim', address: o.SMTP_GONDEREN || o.SMTP_KULLANICI || 'info@ihracatofisim.com' }
  let hata = ''
  return {
    acik: true,
    get hata() { return hata },
    async gonder({ kime, konu, metin }) {
      try { await tasiyici.sendMail({ from: kimden, to: { name: '', address: kime }, subject: konu, text: `${metin}\n\nİhracat Ofisim\nhttps://ihracatofisim.com\n` }); hata = ''; return true } catch (e) { hata = (e as Error).message; console.error('E-posta gönderilemedi:', hata); return false }
    },
  }
}
