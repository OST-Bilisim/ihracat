import { createHmac, timingSafeEqual } from 'node:crypto'

// Kaynak: dev.paytr.com, iFrame API 1. ve 2. adım (28.12.2026)
export interface PaytrAyar { no: string; anahtar: string; tuz: string; test: boolean; adres?: string }
export interface OdemeIstegi {
  oid: string; ip: string; eposta: string; toplam: number; urun: string
  ad: string; adres: string; telefon: string; tamam: string; hata: string
}
const imzala = (metin: string, anahtar: string) => createHmac('sha256', anahtar).update(metin).digest('base64')

export function paytrAyari(o: NodeJS.ProcessEnv): PaytrAyar | null {
  const { PAYTR_MAGAZA_NO: no, PAYTR_ANAHTAR: anahtar, PAYTR_TUZ: tuz } = o
  if (!no && !anahtar && !tuz) return null
  if (!no || !anahtar || !tuz) throw new Error('PAYTR_MAGAZA_NO, PAYTR_ANAHTAR ve PAYTR_TUZ birlikte yazılmalı.')
  return { no, anahtar, tuz, test: o.PAYTR_CANLI !== '1' }
}

export function istekFormu(a: PaytrAyar, i: OdemeIstegi) {
  const sepet = Buffer.from(JSON.stringify([[i.urun, (i.toplam / 100).toFixed(2), 1]])).toString('base64')
  const test = a.test ? '1' : '0', taksitYok = '1', enCok = '0'
  const imza = imzala(`${a.no}${i.ip}${i.oid}${i.eposta}${i.toplam}${sepet}${taksitYok}${enCok}TL${test}${a.tuz}`, a.anahtar)
  return new URLSearchParams({
    merchant_id: a.no, user_ip: i.ip, merchant_oid: i.oid, email: i.eposta, payment_amount: String(i.toplam), paytr_token: imza, user_basket: sepet,
    no_installment: taksitYok, max_installment: enCok, currency: 'TL', test_mode: test, debug_on: test, timeout_limit: '30', lang: 'tr',
    user_name: i.ad.slice(0, 60), user_address: i.adres.slice(0, 400), user_phone: i.telefon.slice(0, 20), merchant_ok_url: i.tamam, merchant_fail_url: i.hata,
  })
}
/** Ödeme formunun tek kullanımlık anahtarı. Kart bilgisi yalnızca PayTR'nin formuna girilir. */
export async function formAl(a: PaytrAyar, i: OdemeIstegi): Promise<string> {
  const y = await fetch(a.adres ?? 'https://www.paytr.com/odeme/api/get-token', { method: 'POST', body: istekFormu(a, i), signal: AbortSignal.timeout(20_000) })
  const v = await y.json().catch(() => ({})) as { status?: string; token?: string; reason?: string }
  if (v.status !== 'success' || !v.token || !/^[\w-]+$/.test(v.token)) throw new Error(`PayTR formu açılmadı: ${v.reason ?? y.status}`)
  return v.token
}
/** Ödeme sonucunu PayTR sunucudan sunucuya bildirir. İmza tutmazsa bildirim yok sayılır. */
export function bildirimGecerli(a: PaytrAyar, f: URLSearchParams) {
  const beklenen = Buffer.from(imzala(`${f.get('merchant_oid')}${a.tuz}${f.get('status')}${f.get('total_amount')}`, a.anahtar)), gelen = Buffer.from(f.get('hash') ?? '')
  return beklenen.length === gelen.length && timingSafeEqual(beklenen, gelen)
}
