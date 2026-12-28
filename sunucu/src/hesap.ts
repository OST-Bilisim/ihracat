// Kayıt, giriş, şifre, davet, ödeme ve sözleşme yolları.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Postaci } from './eposta.ts'
import { form, Hiz, ip, Red, yonlendir } from './http.ts'
import { METINLER } from './metinler.ts'
import { tl, urunAdi, type Odemeler } from './odeme.ts'
import type { Oturum } from './oturum.ts'
import { paketMi } from './paketler.ts'
import * as s from './sayfalar.ts'
import { epostaDuzelt, epostaMi, type Uye, type Uyelik } from './uyelik.ts'

export interface HesapBagi { uyelik: Uyelik; oturum: Oturum; odemeler: Odemeler; posta: Postaci; site: string; ekibe(konu: string, metin: string): void; goster(y: ServerResponse, sayfa: s.Sayfa, durum?: number): void }
const DESTEK = 'info@ostbilisim.com'

export function hesapYollari({ uyelik, oturum, odemeler, posta, site, ekibe, goster }: HesapBagi) {
  // Var olan hesaplarda giriş kilidi yoktur (kullanıcı kararı). Kendi şifresini seçen üyelerde ağ adresi başına yanlış deneme sınırı vardır; hesabı kilitlemez.
  const yanlis = new Hiz(30, 15), kayitHizi = new Hiz(10, 60), postaHizi = new Hiz(4, 60)

  function postala(u: Uye, tur: 'dogrula' | 'sifre') {
    if (!posta.acik || postaHizi.dolu(u.eposta)) return
    postaHizi.say(u.eposta)
    const k = uyelik.belirtecVer(u.id, tur, tur === 'dogrula' ? 72 : 2)
    void posta.gonder(tur === 'dogrula'
      ? { kime: u.eposta, konu: 'E-postanızı doğrulayın', metin: `Merhaba ${u.ad},\n\nİhracat Ofisim hesabınızı açmak için bağlantıya basın:\n${site}/dogrula?k=${k}\n\nBağlantı 3 gün geçerlidir. Kaydı siz yapmadıysanız bu e-postayı silebilirsiniz.` }
      : { kime: u.eposta, konu: 'Şifrenizi yenileyin', metin: `Merhaba ${u.ad},\n\nYeni şifre belirlemek için bağlantıya basın:\n${site}/sifre-yenile?k=${k}\n\nBağlantı 2 saat geçerlidir. İsteği siz yapmadıysanız bu e-postayı silebilirsiniz, şifreniz değişmez.` })
  }
  const kayitAlindi = (e: string) => posta.acik ? s.bilgi('E-postanıza bakın', `${e} adresine bir bağlantı gönderdik. Hesabınızı açmak için bağlantıya basın. Gelmediyse istenmeyen klasörüne bakın.`)
    : s.bilgi('Kaydınızı aldık', `Ekibimiz hesabınızı açıp size haber verecek. Sorularınız için ${DESTEK} adresine yazabilirsiniz.`)
  const degerler = (f: URLSearchParams) => Object.fromEntries([...f].filter(([k]) => k !== 'sifre').map(([k, v]) => [k, v.trim().slice(0, 200)]))
  const sifreHatasi = (x: string) => (x.length < 10 ? 'Şifre en az 10 karakter olmalı.' : x.length > 200 ? 'Şifre çok uzun.' : '')

  async function girisYap(istek: IncomingMessage, y: ServerResponse) {
    const f = await form(istek), yazilan = (f.get('kullanici') ?? '').trim(), d = { kullanici: yazilan.slice(0, 200), sonra: f.get('sonra') ?? '' }
    const uye = uyelik.epostadan(epostaDuzelt(yazilan)), ad = uye?.id ?? yazilan.toLowerCase(), adres = ip(istek)
    if (yazilan.includes('@') && yanlis.dolu(adres)) return goster(y, s.giris('Çok fazla yanlış deneme oldu. 15 dakika sonra yeniden deneyin ya da şifrenizi yenileyin.', d), 429)
    // Kopyalanan şifrenin kenarındaki boşluk da sayılmaz.
    const sifre = f.get('sifre') ?? ''
    if (!(await oturum.sifreDogru(ad, sifre)) && !(await oturum.sifreDogru(ad, sifre.trim()))) { yanlis.say(adres); return goster(y, s.giris('E-posta, kullanıcı adı veya şifre yanlış.', d), 401) }
    if (uye && !uye.dogrulandi) return goster(y, posta.acik ? s.dogrulanmadi(uye.eposta) : kayitAlindi(uye.eposta), 403)
    uyelik.girisYapti(ad)
    yonlendir(y, uyelik.rol(ad) ? '/yonetim' : d.sonra === 'paket' ? '/#paket' : '/', oturum.cerez(ad))
  }

  async function kaydol(istek: IncomingMessage, y: ServerResponse) {
    const f = await form(istek), d = degerler(f), sifre = f.get('sifre') ?? '', e = epostaDuzelt(d.eposta ?? '')
    const hata = !d.ad || d.ad.length > 60 ? 'Adınızı ve soyadınızı yazın.' : !d.firma || d.firma.length > 120 ? 'Firmanızın adını yazın.' : !epostaMi(e) ? 'E-posta adresini kontrol edin. Türkçe harf içeremez.'
      : !/^\+?[\d ()-]{10,20}$/.test(d.telefon ?? '') ? 'Telefon numarasını kontrol edin.' : sifreHatasi(sifre) || (d.kosul ? '' : 'Devam etmek için kullanım koşullarını kabul edin.')
    if (hata) return goster(y, s.kayit(hata, d), 400)
    const adres = ip(istek)
    if (kayitHizi.dolu(adres)) return goster(y, s.kayit(`Bu bağlantıdan çok fazla kayıt yapıldı. Bir saat sonra deneyin ya da ${DESTEK} adresine yazın.`, d), 429)
    kayitHizi.say(adres)
    const ilgi = paketMi(d.paket) && d.paket !== 'deneme' ? d.paket : null, yeniMi = !uyelik.epostadan(e)
    const u = await uyelik.kaydet({ ad: d.ad, firma: d.firma, eposta: e, telefon: d.telefon, sifre, surum: METINLER.kullanim.surum, ticari: Boolean(d.ticari), ilgi })
    if (u) {
      postala(u, 'dogrula')
      if (yeniMi) ekibe(`Yeni kayıt: ${u.ad}`, `${d.firma}\n${u.ad}, ${u.telefon}, ${u.eposta}\n\n${site}/yonetim#musteri-${u.hesap}`)
    } else if (posta.acik && !postaHizi.dolu(e)) {
      postaHizi.say(e)
      void posta.gonder({ kime: e, konu: 'Zaten bir hesabınız var', metin: `Merhaba,\n\nBu adresle yeniden kayıt olunmak istendi. Hesabınız zaten açık:\n${site}/giris\n\nŞifrenizi unuttuysanız: ${site}/sifremi-unuttum` })
    }
    goster(y, kayitAlindi(e)) // adresin kayıtlı olup olmadığı söylenmez
  }

  /** Yol tanınırsa true döner. */
  return async function yolla(istek: IncomingMessage, y: ServerResponse, yol: string, sorgu: URLSearchParams, kim: string | null): Promise<boolean> {
    const post = istek.method === 'POST', k = sorgu.get('k') ?? ''
    const eskimis = (ne: string, adres: string) => goster(y, s.bilgi('Bağlantı geçersiz', 'Bağlantının süresi dolmuş ya da daha önce kullanılmış.', [ne, adres]), 410)
    if (yol === '/giris') {
      if (post) await girisYap(istek, y)
      else if (kim) yonlendir(y, uyelik.rol(kim) ? '/yonetim' : '/')
      else goster(y, s.giris('', { sonra: sorgu.get('sonra') ?? '' }))
    } else if (yol === '/kayit') {
      const paket = sorgu.get('paket') ?? ''
      if (post) await kaydol(istek, y); else if (kim) yonlendir(y, '/#paket'); else goster(y, s.kayit('', { paket: paketMi(paket) ? paket : '' }))
    } else if (yol === '/dogrula') {
      if (!post) goster(y, s.dogrulaOnay(k))
      else {
        const u = uyelik.belirtec('dogrula', (await form(istek)).get('k') ?? '')
        if (u) uyelik.dogrula(u.id)
        // Doğrudan giriş yapılmaz: kaydı başkası yapmışsa şifreyi bilen odur.
        if (u) goster(y, s.giris('', { kullanici: u.eposta, sonra: uyelik.hesap(u.hesap)?.ilgi ? 'paket' : '' }, 'E-postanız doğrulandı. Şimdi giriş yapın.')); else eskimis('Giriş yap', '/giris')
      }
    } else if (yol === '/dogrula-yeniden' && post) {
      const e = epostaDuzelt((await form(istek)).get('eposta') ?? ''), u = uyelik.epostadan(e)
      if (u && !u.dogrulandi) postala(u, 'dogrula')
      goster(y, kayitAlindi(e))
    } else if (yol === '/sifremi-unuttum') {
      if (!post) goster(y, posta.acik ? s.unuttum() : s.bilgi('Şifrenizi mi unuttunuz?', `${DESTEK} adresine kayıtlı e-postanızdan yazın, yeni şifre bağlantınızı gönderelim.`, ['Girişe dön', '/giris']))
      else {
        const e = epostaDuzelt((await form(istek)).get('eposta') ?? '')
        if (!epostaMi(e)) goster(y, s.unuttum('E-posta adresini kontrol edin.', { eposta: e }), 400)
        else {
          const u = uyelik.epostadan(e); if (u) postala(u, 'sifre')
          goster(y, s.bilgi('E-postanıza bakın', `${e} adresiyle açılmış bir hesap varsa bağlantı gönderdik.`, ['Girişe dön', '/giris']))
        }
      }
    } else if (yol === '/sifre-yenile') {
      const f = post ? await form(istek) : null, deger = f?.get('k') ?? k, u = uyelik.belirtec('sifre', deger), sifre = f?.get('sifre') ?? ''
      if (!u) eskimis('Yeni bağlantı iste', '/sifremi-unuttum')
      else if (!f) goster(y, s.yeniSifre(deger))
      else if (sifreHatasi(sifre)) goster(y, s.yeniSifre(deger, sifreHatasi(sifre)), 400)
      else { await uyelik.sifreYenile(u, sifre); goster(y, s.giris('', { kullanici: u.eposta }, 'Şifreniz değişti. Yeni şifrenizle giriş yapın.')) }
    } else if (yol === '/davet') {
      const f = post ? await form(istek) : null, deger = f?.get('k') ?? k, v = uyelik.davet(deger)
      if (!v) { eskimis('Giriş yap', '/giris'); return true }
      const d = f ? degerler(f) : {}, sifre = f?.get('sifre') ?? '', hata = !f ? '' : !d.ad || d.ad.length > 60 ? 'Adınızı ve soyadınızı yazın.' : sifreHatasi(sifre) || (d.kosul ? '' : 'Kullanım koşullarını kabul edin.')
      if (!f || hata) goster(y, s.davet(deger, v.h.firma, v.d.eposta, hata, d), hata ? 400 : 200)
      else {
        const u = await uyelik.davetKabul(deger, d.ad, sifre, METINLER.kullanim.surum)
        if (u) goster(y, s.giris('', { kullanici: u.eposta }, 'Hesabınız açıldı. Şimdi giriş yapın.')); else eskimis('Giriş yap', '/giris')
      }
    } else if (yol.startsWith('/sozlesme/') && !post) {
      const ad = yol.slice('/sozlesme/'.length)
      if (!Object.hasOwn(METINLER, ad)) return false
      goster(y, s.sozlesme(ad as keyof typeof METINLER))
    } else if (yol === '/paytr/bildirim' && post) {
      const o = odemeler.bildirim(await form(istek, 20_000))
      y.writeHead(200, { 'content-type': 'text/plain' }).end('OK') // PayTR yalnızca bu yanıtı kabul eder
      if (o) {
        ekibe(o.durum === 'odendi' ? `Ödeme alındı: ${o.firma}` : `Ödeme incelenmeli: ${o.firma}`, `${urunAdi(o)}, KDV dahil ${tl(o.toplam)}${o.test ? ' (deneme ödemesi)' : ''}\n${o.durum === 'odendi' ? 'Fatura kesilecek.' : o.sonuc}\n\n${site}/yonetim#odemeler`)
        if (o.durum === 'odendi') void posta.gonder({ kime: o.eposta, konu: 'Ödemeniz alındı', metin: `Merhaba,\n\n${urunAdi(o)} paketiniz açıldı. Ödenen tutar KDV dahil ${tl(o.toplam)}.\nFaturanız ayrıca gönderilecek. Paket kendiliğinden yenilenmez; süre bitmeden size haber veririz.\n\nSatış sözleşmesi: ${site}/sozlesme/satis\nPortal: ${site}` })
      }
    } else if (yol.startsWith('/odeme/') && !post) {
      if (!kim) { yonlendir(y, '/giris'); return true }
      const [no, son] = yol.slice('/odeme/'.length).split('/'), o = odemeler.oku(no)
      if (!o || o.hesap !== uyelik.kimlik(kim).hesap) throw new Red(404, 'Ödeme bulunamadı.')
      goster(y, son !== 'sonuc' && o.form && o.durum === 'bekliyor' && Date.now() - o.t < 30 * 60_000 ? s.odemeFormu(o) : s.odemeSonucu(o))
    } else return false
    return true
  }
}
