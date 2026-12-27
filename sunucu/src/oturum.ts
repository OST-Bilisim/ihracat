import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Depo } from './depo.ts'

const turet = promisify(scrypt) as (sifre: string, tuz: Buffer, uzunluk: number) => Promise<Buffer>
const SURE = 30 * 24 * 3600 // saniye
export const CEREZ = '__Host-oturum'
export const AD_KURALI = /^[a-z0-9][a-z0-9_-]{1,31}$/

type Kullanicilar = Record<string, { tuz: string; ozet: string }>

export class Oturum {
  private anahtar: string
  private depo: Depo
  constructor(depo: Depo) {
    this.depo = depo
    let a = depo.oku<string | null>('anahtar.json', null)
    if (!a) { a = randomBytes(32).toString('hex'); depo.yaz('anahtar.json', a) }
    this.anahtar = a
  }
  private kullanicilar() { return this.depo.oku<Kullanicilar>('kullanicilar.json', {}) }

  /** Kullanıcı ekler ya da şifresini yeniler. Yeni şifre yalnızca bir kez görünür. */
  async sifreVer(ad: string) {
    if (!AD_KURALI.test(ad)) throw new Error('Kullanıcı adı 2-32 karakter olmalı; küçük harf (a-z), rakam, - ve _ kullanın.')
    const harfler = 'abcdefghjkmnpqrstuvwxyz23456789'
    const sifre = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => harfler[randomInt(harfler.length)]).join('')).join('-')
    const tuz = randomBytes(16)
    const ozet = await turet(sifre, tuz, 32)
    this.depo.yaz('kullanicilar.json', { ...this.kullanicilar(), [ad]: { tuz: tuz.toString('hex'), ozet: ozet.toString('hex') } })
    return sifre
  }
  sil(ad: string) {
    const { [ad]: silinen, ...kalan } = this.kullanicilar()
    this.depo.yaz('kullanicilar.json', kalan)
    return Boolean(silinen)
  }
  private bul(ad: string) { const k = this.kullanicilar(); return Object.hasOwn(k, ad) ? k[ad] : null }

  async sifreDogru(ad: string, sifre: string) {
    const k = this.bul(ad)
    // Kullanıcı yoksa da aynı iş yapılır; yanıt süresi adın varlığını ele vermez.
    const ozet = await turet(sifre, Buffer.from(k?.tuz ?? '00'.repeat(16), 'hex'), 32)
    return Boolean(k) && timingSafeEqual(ozet, Buffer.from(k!.ozet, 'hex'))
  }
  // Şifre özeti imzaya girer: şifre yenilenince ya da kullanıcı silinince eski oturumlar düşer.
  private imza(ad: string, bitis: number, ozet: string) { return createHmac('sha256', this.anahtar).update(`${ad}.${bitis}.${ozet}`).digest('hex') }

  cerez(ad: string, simdi = Date.now()) {
    const bitis = Math.floor(simdi / 1000) + SURE
    return `${CEREZ}=${ad}.${bitis}.${this.imza(ad, bitis, this.bul(ad)!.ozet)}; Path=/; Max-Age=${SURE}; HttpOnly; Secure; SameSite=Lax`
  }
  static cikis = `${CEREZ}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

  kim(cerezler: string | undefined, simdi = Date.now()): string | null {
    const deger = cerezler?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${CEREZ}=`))?.slice(CEREZ.length + 1)
    const [ad, bitis, imza] = deger?.split('.') ?? []
    if (!ad || !imza || !(Number(bitis) * 1000 > simdi)) return null
    const k = this.bul(ad)
    if (!k) return null
    const beklenen = Buffer.from(this.imza(ad, Number(bitis), k.ozet)), gelen = Buffer.from(imza)
    return beklenen.length === gelen.length && timingSafeEqual(beklenen, gelen) ? ad : null
  }
}

/** Aynı adresten 15 dakikada en çok 10 hatalı deneme. */
export class DenemeSayaci {
  private kayit = new Map<string, { sayi: number; bitis: number }>()
  dolu(ip: string, simdi = Date.now()) { const k = this.kayit.get(ip); return Boolean(k && k.bitis > simdi && k.sayi >= 10) }
  hata(ip: string, simdi = Date.now()) {
    for (const [a, k] of this.kayit) if (k.bitis <= simdi) this.kayit.delete(a)
    const k = this.kayit.get(ip)
    if (k) k.sayi++; else this.kayit.set(ip, { sayi: 1, bitis: simdi + 15 * 60_000 })
  }
  temizle(ip: string) { this.kayit.delete(ip) }
}
