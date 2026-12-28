import { randomBytes } from 'node:crypto'
import type { Depo } from './depo.ts'
import { Red } from './http.ts'
import { EKSIK_BILGILER } from './metinler.ts'
import { PAKETLER, tutar, type Donem, type PaketId } from './paketler.ts'
import { bildirimGecerli, formAl, type PaytrAyar } from './paytr.ts'
import { DONEM_AY, type Fatura, type Uye, type Uyelik } from './uyelik.ts'

export interface Odeme {
  no: string; hesap: string; firma: string; kim: string; eposta: string; t: number
  paket: PaketId; donem: Donem; net: number; kdv: number; toplam: number; indirim: number
  fatura: Fatura; telefon: string; onay: string; kosul: Uye['onay'] // ödemeden önce onaylanan satış metninin ve ticari amaç beyanının sürümü, kayıttaki kullanım koşulu onayı; üyelik silinse de ödemeyle kalır
  test: boolean; durum: 'bekliyor' | 'odendi' | 'basarisiz' | 'incele' | 'iade'
  form?: string; sonuc?: string; odendi?: number; faturaNo?: string
}
export const urunAdi = (o: Pick<Odeme, 'paket' | 'donem'>) => `İhracat Ofisim ${PAKETLER[o.paket].ad}, ${o.donem === 'ay' ? '1 ay' : '1 yıl'}`
export const tl = (kurus: number) => `${(kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL`

export class Odemeler {
  private depo: Depo; private uyelik: Uyelik; private ayar: () => PaytrAyar | null; private site: string
  constructor(depo: Depo, uyelik: Uyelik, ayar: () => PaytrAyar | null, site: string) { this.depo = depo; this.uyelik = uyelik; this.ayar = ayar; this.site = site }

  get paytr() { return this.ayar() }
  /** Canlı satış, sözleşmedeki şirket bilgileri tamamlanmadan açılmaz. */
  get canli() { return Boolean(this.paytr && !this.paytr.test && !EKSIK_BILGILER.length) }
  /** Deneme kipinde sahte kartla ödenebilir; bu yüzden yalnızca panelde deneme hesabı diye işaretlenen firmalara açıktır. */
  acik(hesap: string) { return this.canli || Boolean(this.paytr?.test && this.uyelik.hesap(hesap)?.test) }
  oku(no: string) { return /^IO[0-9a-f]{20}$/.test(no) ? this.depo.oku<Odeme | null>(`odeme/${no}.json`, null) : null }
  yaz(no: string, degisim: Partial<Odeme>) { const o = this.oku(no); if (!o) throw new Red(404, 'Ödeme bulunamadı.'); const y = { ...o, ...degisim }; this.depo.yaz(`odeme/${no}.json`, y); return y }
  hepsi() { return this.depo.liste('odeme').map((no) => this.oku(no)).filter((o) => o !== null).sort((a, b) => b.t - a.t) }

  async baslat(uye: Uye, g: { paket: PaketId; donem: Donem; fatura: Fatura; telefon: string; onay: string }, ip: string): Promise<Odeme> {
    const paytr = this.paytr
    if (!paytr || !this.acik(uye.hesap)) throw new Red(503, 'Online ödeme şu an kapalı.')
    const indirim = g.donem === 'ay' ? this.uyelik.fiyatIndirimi(uye.hesap) : 0
    const o: Odeme = { no: `IO${randomBytes(10).toString('hex')}`, hesap: uye.hesap, firma: this.uyelik.hesap(uye.hesap)!.firma, kim: uye.id, eposta: uye.eposta, t: Date.now(), ...g, ...tutar(g.paket, g.donem, indirim), indirim, kosul: uye.onay, test: paytr.test, durum: 'bekliyor' }
    this.depo.yaz(`odeme/${o.no}.json`, o) // önce kaydedilir: bildirim gelirse karşılığı bulunur
    try {
      const form = await formAl(paytr, { oid: o.no, ip, eposta: o.eposta, toplam: o.toplam, urun: urunAdi(o), ad: uye.ad, adres: g.fatura.adres, telefon: g.telefon, tamam: `${this.site}/odeme/${o.no}/sonuc`, hata: `${this.site}/odeme/${o.no}/sonuc` })
      this.uyelik.olay(uye.hesap, uye.id, 'odeme-basladi', `${urunAdi(o)}, ${tl(o.toplam)}`)
      return this.yaz(o.no, { form })
    } catch (e) {
      console.error(e)
      this.yaz(o.no, { durum: 'basarisiz', sonuc: 'Ödeme formu açılamadı' })
      this.uyelik.olay(uye.hesap, uye.id, 'odeme-hata', 'Ödeme formu açılamadı')
      throw new Red(502, 'Ödeme sayfası açılamadı. Biraz sonra yeniden deneyin ya da info@ostbilisim.com adresine yazın.')
    }
  }

  /** Mağaza bilgilerini PayTR'ye deneme formu açtırarak dener; karttan çekim olmaz. Sorun yoksa boş döner. */
  async dene(ip: string): Promise<string> {
    if (!this.paytr) return 'Kayıtlı bilgi yok'
    try {
      await formAl({ ...this.paytr, test: true }, { oid: `IODENE${randomBytes(8).toString('hex')}`, ip, eposta: 'info@ostbilisim.com', toplam: 100, urun: 'Ayar denemesi', ad: 'İhracat Ofisim', adres: 'Ankara', telefon: '03128701506', tamam: this.site, hata: this.site })
      return ''
    } catch (e) { const m = (e as Error).message; return m.startsWith('PayTR') ? m : 'PayTR’ye ulaşılamadı.' }
  }

  /** PayTR bildirimi. Aynı bildirim birden çok gelebilir; paket yalnızca bir kez açılır. Ödeme bu çağrıda tamamlandıysa kaydı döndürür. */
  bildirim(f: URLSearchParams): Odeme | null {
    if (!this.paytr || !bildirimGecerli(this.paytr, f)) throw new Red(400, 'Geçersiz bildirim.')
    const o = this.oku(f.get('merchant_oid') ?? '')
    if (!o) throw new Red(404, 'Ödeme bulunamadı.')
    if (o.durum !== 'bekliyor' && o.durum !== 'basarisiz') return null
    if (f.get('status') !== 'success') {
      const sonuc = (f.get('failed_reason_msg') || 'Ödeme tamamlanmadı').slice(0, 200)
      this.yaz(o.no, { durum: 'basarisiz', sonuc }); this.uyelik.olay(o.hesap, o.kim, 'odeme-hata', sonuc)
      return null
    }
    const sorun = Number(f.get('payment_amount') ?? f.get('total_amount')) !== o.toplam ? 'Tutar farklı' : !['TL', 'TRY'].includes(f.get('currency') ?? 'TL') ? 'Para birimi farklı' : f.get('test_mode') === '1' && !o.test ? 'Deneme ödemesi' : !this.uyelik.hesap(o.hesap) ? 'Hesap silinmiş' : ''
    if (sorun) { console.error(`Ödeme incelenmeli: ${o.no}, ${sorun}`); return this.yaz(o.no, { durum: 'incele', sonuc: sorun }) }
    const y = this.yaz(o.no, { durum: 'odendi', odendi: Date.now(), sonuc: '' })
    this.uyelik.olay(o.hesap, o.kim, 'odeme-tamam', `${urunAdi(o)}, ${tl(o.toplam)}${o.test ? ' (deneme)' : ''}`)
    this.uyelik.paketAc(o.hesap, 'sistem', o.paket, DONEM_AY[o.donem])
    return y
  }
}
