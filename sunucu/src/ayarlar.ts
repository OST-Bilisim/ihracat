import type { Depo } from './depo.ts'
import { postaci, type Postaci } from './eposta.ts'
import { Red } from './http.ts'
import { OLCUM_ONAYI } from './metinler.ts'
import { donusumKodu, etiketKodu, type Olcum } from './olcum.ts'
import type { PaytrAyar } from './paytr.ts'

interface PostaKaydi { sunucu: string; port: number; kullanici: string; sifre: string; gonderen: string; yerel: boolean }
interface Kayit { paytr?: { no: string; anahtar: string; tuz: string; canli: boolean }; posta?: PostaKaydi; olcum?: Olcum | null }
const DOSYA = 'ayarlar.json'

const alan = (v: unknown, enCok = 200) => {
  if (typeof v !== 'string' || v.length > enCok || /[\r\n\0]/.test(v)) throw new Red(400, 'Geçersiz veri.')
  return v.trim()
}

/**
 * Yönetim panelinden girilen PayTR ve e-posta bilgileri. Panelde kayıt varsa .env değerlerinin yerine geçer.
 * Dosyayı yalnızca uygulama okuyabilir. Gizli değerler hiçbir yanıtta ve günlükte yer almaz.
 */
export class Ayarlar {
  private depo: Depo; private ilkPaytr: PaytrAyar | null; private ilkPosta: Postaci
  private kayit: Kayit; private gonderici: Postaci
  constructor(depo: Depo, paytr: PaytrAyar | null, posta: Postaci) {
    this.depo = depo; this.ilkPaytr = paytr; this.ilkPosta = posta
    this.kayit = depo.oku<Kayit>(DOSYA, {}); this.gonderici = this.postaAc()
  }
  private postaAc() {
    const p = this.kayit.posta
    return p ? postaci({ SMTP_SUNUCU: p.sunucu, SMTP_PORT: String(p.port), SMTP_KULLANICI: p.kullanici, SMTP_SIFRE: p.sifre, SMTP_GONDEREN: p.gonderen, SMTP_YEREL: p.yerel ? '1' : '' }) : this.ilkPosta
  }
  private yaz(degisim: Kayit) { const k = { ...this.kayit, ...degisim }; this.depo.yaz(DOSYA, k); this.kayit = k; if ('posta' in degisim) this.gonderici = this.postaAc() }

  get paytr(): PaytrAyar | null {
    const p = this.kayit.paytr
    return p ? { no: p.no, anahtar: p.anahtar, tuz: p.tuz, test: !p.canli, adres: this.ilkPaytr?.adres } : this.ilkPaytr
  }
  /** Ayar değişince yeni sunucuyu kullanan tek gönderici. */
  readonly posta: Postaci = ((a: Ayarlar) => ({ get acik() { return a.gonderici.acik }, get hata() { return a.gonderici.hata }, get tekil() { return a.gonderici.tekil }, gonder: (p) => a.gonderici.gonder(p) }) satisfies Postaci)(this)

  /** Panelde gösterilecek hali: gizli değerler yok. */
  ozet() {
    const p = this.kayit.posta
    return {
      paytr: { kayitli: Boolean(this.paytr), sunucudan: Boolean(this.ilkPaytr && !this.kayit.paytr), canli: Boolean(this.paytr && !this.paytr.test) },
      posta: p ? { sunucu: p.sunucu, port: p.port, kullanici: p.kullanici, gonderen: p.gonderen, yerel: p.yerel } : null,
    }
  }
  /** Yalnızca panelden açıldıysa dolu: metinler onaylanmadan ziyaretçiye bant gösterilmez, etiket yüklenmez. */
  get olcum(): Olcum | null { const o = this.kayit.olcum; return o?.acik && OLCUM_ONAYI.aktarim ? o : null }
  get olcumKaydi(): Olcum | null { return this.kayit.olcum ?? null }
  olcumYaz(g: Record<string, unknown>) {
    const oku = (v: unknown) => (typeof v === 'string' ? v.slice(0, 5000) : ''), kayit = donusumKodu(oku(g.kayit)), satis = donusumKodu(oku(g.satis))
    if (!kayit || !satis) throw new Red(400, `${!kayit ? 'Kayıt' : 'Satış'} dönüşümünün kodunda AW- ile başlayan kimlik bulunamadı. Google Ads’in verdiği kodu olduğu gibi yapıştırın.`)
    if (kayit === satis) throw new Red(400, 'Kayıt ve satış için Google Ads’te iki ayrı dönüşüm açın; iki alana aynı kod yazıldı.')
    this.yaz({ olcum: { etiket: etiketKodu(oku(g.etiket)) ?? kayit.split('/')[0], kayit, satis, acik: this.kayit.olcum?.acik ?? false } })
  }
  olcumAc(acik: boolean) { const o = this.kayit.olcum; if (!o) throw new Red(409, 'Önce Google kodlarını kaydedin.'); if (acik && !OLCUM_ONAYI.aktarim) throw new Red(409, 'Çerez ve KVKK metni hukukçu onayını bekliyor. Onaylanan metin yeni sürümle gelince ölçümü açabilirsiniz.'); this.yaz({ olcum: { ...o, acik } }) }

  /** Yeni mağaza bilgisi her zaman deneme kipinde başlar. */
  paytrYaz(g: Record<string, unknown>) {
    const no = alan(g.no, 20), anahtar = alan(g.anahtar), tuz = alan(g.tuz)
    if (!/^\d+$/.test(no)) throw new Red(400, 'Mağaza numarası yalnızca rakamdan oluşur.')
    if (!anahtar || !tuz) throw new Red(400, 'Mağaza parolası ve gizli anahtar boş olamaz.')
    this.yaz({ paytr: { no, anahtar, tuz, canli: false } })
  }
  kip(canli: boolean) {
    const p = this.paytr; if (!p) throw new Red(409, 'Önce PayTR bilgilerini kaydedin.')
    this.yaz({ paytr: { no: p.no, anahtar: p.anahtar, tuz: p.tuz, canli } })
  }
  postaYaz(g: Record<string, unknown>) {
    const eski = this.kayit.posta, sunucu = alan(g.sunucu), kullanici = alan(g.kullanici), gonderen = alan(g.gonderen), port = Number(g.port), yerel = g.yerel === true
    let sifre = typeof g.sifre === 'string' && g.sifre.length <= 200 ? g.sifre : ''
    if (!/^[\w.-]+$/.test(sunucu)) throw new Red(400, 'Posta sunucusunun adresini yazın, örneğin mail.firma.com.')
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Red(400, 'Port numarası geçersiz. Genellikle 587 ya da 465 olur.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gonderen)) throw new Red(400, 'Gönderen e-posta adresini yazın.')
    // Kayıtlı şifre yalnızca aynı sunucu ve kullanıcı için kullanılır; başka bir sunucuya gönderilmez.
    if (!sifre && eski && eski.sunucu === sunucu && eski.port === port && eski.kullanici === kullanici && eski.yerel === yerel) sifre = eski.sifre
    if (kullanici && !sifre) throw new Red(400, 'E-posta şifresini yazın.')
    this.yaz({ posta: { sunucu, port, kullanici, sifre, gonderen, yerel } })
  }
}
