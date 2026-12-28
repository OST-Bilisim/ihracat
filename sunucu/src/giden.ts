// Giden e-posta kutusu. Gönderilemeyen e-posta kaybolmaz: diske yazılır, sunucu ayarı girilince ya da düzelince gider.
import { randomUUID } from 'node:crypto'
import type { Depo } from './depo.ts'
import type { Posta, Postaci } from './eposta.ts'
import { Hiz } from './http.ts'
import type { Uye, Uyelik } from './uyelik.ts'

type UyePostasi = 'hosgeldin' | 'dogrula' | 'sifre'
/** `uye` doluysa metin gönderim anında yazılır: gizli bağlantı diske yazılmaz, süresi de gönderince başlar. */
interface Bekleyen extends Posta { id: string; t: number; son: number; sira: number; uye?: { id: string; tur: UyePostasi }; sorun?: string }
interface Kutu { liste: Bekleyen[]; hata: { t: number; neden: string } | null; giden: number | null }
const DOSYA = 'giden.json', DK = 60_000, GUN = 864e5
const ARALIK = [1, 5, 15, 60] // sunucu yanıt vermezse yeniden deneme, dakika
const ADI: Record<UyePostasi, string> = { hosgeldin: 'hoş geldiniz ve doğrulama', dogrula: 'doğrulama', sifre: 'şifre yenileme' }

export class Giden implements Postaci {
  private depo: Depo; private uyelik: Uyelik; private posta: Postaci; private site: string
  private suruyor = false; private bekle = 0; private ustUste = 0; private hiz = new Hiz(4, 60)
  constructor(depo: Depo, uyelik: Uyelik, posta: Postaci, site: string) { this.depo = depo; this.uyelik = uyelik; this.posta = posta; this.site = site }

  get acik() { return this.posta.acik }
  get hata() { return this.posta.hata }
  private kutu() { return this.depo.oku<Kutu>(DOSYA, { liste: [], hata: null, giden: null }) }
  private yaz(degisim: (k: Kutu) => Partial<Kutu>) { const k = this.kutu(); this.depo.yaz(DOSYA, { ...k, ...degisim(k) }) }
  private ekle(p: Posta, gecerli: number, uye?: Bekleyen['uye']) {
    const t = Date.now()
    this.yaz((k) => ({ liste: [...k.liste, { ...p, id: randomUUID(), t, son: t + gecerli, sira: t, uye }] }))
    void this.calis()
  }

  /** Kutuya koyar ve hemen göndermeyi dener. */
  async gonder(p: Posta) { this.ekle(p, (p.gun ?? 30) * GUN); return true }
  /** Beklemeden gönderir, olmazsa saklamaz. Sonucu ekranda gösterilen e-postalar için. */
  async hemen(p: Posta) { const gitti = await this.posta.gonder(p); this.sonuc(gitti); return gitti }

  /** Aynı kişiye saatte en çok dört e-posta gider; sınır dolduysa false döner. */
  uyeye(u: Uye, tur: UyePostasi) {
    if (this.hiz.dolu(u.eposta)) return false
    this.hiz.say(u.eposta)
    if (tur === 'dogrula' && this.kutu().liste.some((b) => b.uye?.id === u.id && b.uye.tur === 'hosgeldin')) return true // sıradaki e-postada bağlantı zaten var
    // Aynı türden bekleyen varsa ikincisi birincinin bağlantısını geçersiz kılardı.
    this.yaz((k) => ({ liste: k.liste.filter((b) => b.uye?.id !== u.id || (b.uye.tur === 'sifre') !== (tur === 'sifre')) }))
    if (tur === 'hosgeldin') this.uyelik.uyeYaz(u.id, () => ({ hosgeldin: Date.now() }))
    this.ekle({ kime: u.eposta, konu: '', metin: '', hesap: u.hesap }, tur === 'sifre' ? 2 * 60 * DK : 30 * GUN, { id: u.id, tur })
    return true
  }
  /** E-posta kapalıyken kayıt olup hoş geldiniz e-postası almamış üyeler. */
  eksikler() { for (const u of Object.values(this.uyelik.uyeler())) if (u.yetki === 'sahip' && !u.dogrulandi && !u.hosgeldin) this.uyeye(u, 'hosgeldin') }

  private hazirla(b: Bekleyen): Posta | null {
    if (!b.uye) return b
    const { id, tur } = b.uye, u = this.uyelik.uye(id)
    if (!u || (tur !== 'sifre' && u.dogrulandi)) return null
    const k = this.uyelik.belirtecVer(id, tur === 'sifre' ? 'sifre' : 'dogrula', tur === 'sifre' ? 2 : 72), dogrula = `${this.site}/dogrula?k=${k}\n\nBağlantı 3 gün geçerlidir.`
    const kapanis = 'Kaydı siz yapmadıysanız bu e-postayı silebilirsiniz.'
    return { kime: u.eposta, ...{
      hosgeldin: { konu: 'Hoş geldiniz, e-postanızı doğrulayın', metin: `Merhaba ${u.ad},\n\nİhracat Ofisim hesabınız açıldı. E-posta adresinizi doğrulamak için bağlantıya basın:\n${dogrula} Beklemeden portalı kullanmaya başlayabilirsiniz:\n\n1. Kataloğunuzu yükleyin.\n2. Okunan ürün bilgilerini onaylayın.\n3. Ülke seçip alıcı araştırmasını başlatın.\n\nPortal: ${this.site}\nSorularınız için: info@ostbilisim.com\n\n${kapanis}` },
      dogrula: { konu: 'E-postanızı doğrulayın', metin: `Merhaba ${u.ad},\n\nE-posta adresinizi doğrulamak için bağlantıya basın:\n${dogrula} Daha önce gönderdiğimiz bağlantı artık çalışmaz.\n\n${kapanis}` },
      sifre: { konu: 'Şifrenizi yenileyin', metin: `Merhaba ${u.ad},\n\nYeni şifre belirlemek için bağlantıya basın:\n${this.site}/sifre-yenile?k=${k}\n\nBağlantı 2 saat geçerlidir. İsteği siz yapmadıysanız bu e-postayı silebilirsiniz, şifreniz değişmez.` },
    }[tur] }
  }
  private sonuc(gitti: boolean) { this.yaz(() => (gitti ? { hata: null, giden: Date.now() } : this.posta.acik && !this.posta.tekil ? { hata: { t: Date.now(), neden: this.posta.hata || 'Gönderilemedi.' } } : {})) }

  /** Sırası gelenleri tek tek gönderir. Dakikada bir ve her yeni e-postada çağrılır. */
  async calis() {
    if (this.suruyor) return
    this.suruyor = true
    try {
      // Süresi geçen ve hesabı silinen müşteriye ait e-postalar atılır.
      const { liste } = this.kutu(), kalan = liste.filter((b) => b.son > Date.now() && (!b.hesap || this.uyelik.hesap(b.hesap)))
      if (kalan.length < liste.length) this.yaz(() => ({ liste: kalan }))
      for (;;) {
        const b = this.posta.acik && Date.now() >= this.bekle ? this.kutu().liste.filter((x) => x.sira <= Date.now()).sort((x, y) => x.sira - y.sira)[0] : undefined
        if (!b) return
        const p = this.hazirla(b), gitti = p ? await this.posta.gonder(p) : true
        if (p) this.sonuc(gitti)
        if (gitti) {
          this.ustUste = 0
          this.yaz((k) => ({ liste: k.liste.filter((x) => x.id !== b.id) }))
          if (p && b.uye) this.uyelik.olay(b.hesap!, 'sistem', 'eposta', `${ADI[b.uye.tur]} e-postası`)
          continue
        }
        // Yalnızca bu alıcıya gitmiyorsa sıra diğerlerine geçer; sunucu yanıt vermiyorsa hepsi bekler.
        const tekil = this.posta.tekil, ara = (tekil ? 60 : ARALIK[Math.min(this.ustUste++, ARALIK.length - 1)]) * DK
        if (!tekil) this.bekle = Date.now() + ara
        this.yaz((k) => ({ liste: k.liste.map((x) => (x.id === b.id ? { ...x, sira: Date.now() + ara, sorun: tekil ? this.posta.hata : undefined } : x)) }))
      }
    } catch (e) { console.error(e) } finally { this.suruyor = false }
  }
  /** Ayar değişince bekleme süresine bakmadan hepsini yeniden dener. */
  yenidenDene() { this.bekle = 0; this.ustUste = 0; this.yaz((k) => ({ liste: k.liste.map((b) => ({ ...b, sira: b.t })) })); void this.calis() }

  /** Panelde gösterilen durum. */
  ozet() {
    const k = this.kutu()
    return { bekleyen: k.liste.length, hata: this.acik ? k.hata : null, giden: k.giden, gitmeyen: k.liste.filter((b) => b.sorun).slice(0, 10).map((b) => ({ kime: b.uye ? this.uyelik.uye(b.uye.id)?.eposta ?? b.kime : b.kime, neden: b.sorun! })) }
  }
}
