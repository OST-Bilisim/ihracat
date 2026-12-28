// İhracat Ofisim ekibinin baktığı panelin verisi. Yalnızca çalışan hesapları girer.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Ayarlar } from './ayarlar.ts'
import type { Postaci } from './eposta.ts'
import type { Giden } from './giden.ts'
import { ip, json, jsonGovde, Red } from './http.ts'
import { EKSIK_BILGILER, OLCUM_ONAYI } from './metinler.ts'
import { type Odeme, type Odemeler } from './odeme.ts'
import { AD_KURALI } from './oturum.ts'
import { ayEkle, PAKETLER, paketMi, type PaketId } from './paketler.ts'
import { ASAMALAR, type Hesap, type Uyelik } from './uyelik.ts'

const GUN = 864e5
export const bugunTr = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })

/** Müşterinin geldiği son adım; panelde bu sırayla görünür. Paket sayfası, denemeyi bitirmeden açıldıysa adım sayılmaz. */
export const ADIMLAR = [['kayit', 'Kayıt oldu'], ['katalog-bitti', 'Katalog okuttu'], ['urun', 'Ürün onayladı'], ['arastirma-bitti', 'Araştırma yaptı'], ['karne', 'Firma karnesi inceledi'], ['paket-inceledi', 'Paketleri inceledi'], ['odeme-tamam', 'Satın aldı']] as const

const PREMIUM_ALDI = 'Premium satın aldı, uzmanımız karşılayacak'
/** Ekibin şimdi ilgilenmesi gereken neden; yoksa boş. Ekip işlem yapınca, yeni bir gelişme olana kadar listeden düşer. */
export function neden(h: Hesap, hak: { paket: PaketId; suresiDoldu: boolean }, simdi = Date.now()): string {
  const { asama, hatirlat, sonIslem } = h.takip, yeni = (t: number | undefined) => t !== undefined && t > sonIslem
  if (h.son.talep !== undefined && yeni(h.son.talep)) return 'Sizden dönüş bekliyor'
  if (h.paket === 'premium' && !hak.suresiDoldu && yeni(h.son['odeme-tamam'])) return PREMIUM_ALDI
  if (hatirlat && hatirlat <= bugunTr(simdi)) return 'Bugün aranacak'
  if (asama === 'Vazgeçti') return ''
  if (yeni(h.son['odeme-hata']) && (h.son['odeme-tamam'] ?? 0) < h.son['odeme-hata']!) return 'Ödemesi tamamlanmadı'
  if (hatirlat) return '' // ileri bir tarihe söz verilmiş
  if (hak.suresiDoldu && yeni(h.bitis!)) return 'Paketinin süresi doldu'
  if (hak.paket !== 'deneme') return h.bitis! - simdi < 7 * GUN && sonIslem < h.bitis! - 7 * GUN ? 'Paketi bir hafta içinde bitiyor' : ''
  if (yeni(h.son['odeme-basladi']) && simdi - h.son['odeme-basladi']! > 3600_000) return 'Ödeme sayfasından döndü'
  if (h.secim) return !sonIslem && simdi - h.kayit > 3600_000 ? `${PAKETLER[h.secim].ad} seçti, ödeme yapmadı` : ''
  if (yeni(h.son.sinir)) return 'Deneme hakkı bitti, devam etmek istedi'
  if (yeni(h.ilk['arastirma-bitti'])) return 'Denemeyi tamamladı, paket almadı'
  if (yeni(h.son['katalog-hata']) || yeni(h.son['arastirma-hata'])) return 'Hata aldı'
  if (sonIslem) return ''
  if (!h.son.giris) return simdi - h.kayit > 3600_000 ? 'Kayıt oldu, portala hiç girmedi' : ''
  if (simdi - h.sonHareket < GUN) return ''
  return !h.ilk['katalog-bitti'] ? 'Katalog yüklemedi' : !h.ilk.urun ? 'Ürününü onaylamadı' : 'Araştırma yapmadı'
}

export function yonetimYollari({ uyelik, odemeler, ayarlar, posta, site, ekipEposta }: { uyelik: Uyelik; odemeler: Odemeler; ayarlar: Ayarlar; posta: Giden; site: string; ekipEposta: string[] }) {
  const odemeOzeti = ({ form: _, ...o }: Odeme) => o
  function ozet(h: Hesap) {
    const s = uyelik.sahip(h.id), hak = uyelik.haklar(h.id)
    const adim = ADIMLAR.findLastIndex(([t]) => (h.ilk[t] !== undefined && (t !== 'paket-inceledi' || h.ilk['arastirma-bitti'] !== undefined)) || (t === 'odeme-tamam' && h.paket !== 'deneme'))
    return { id: h.id, firma: h.firma, ad: s?.ad ?? '', eposta: s?.eposta ?? '', telefon: s?.telefon ?? '', kayit: h.kayit, ilgi: h.ilgi, adim, ilk: h.ilk, sonHareket: h.sonHareket, dogrulandi: Boolean(s?.dogrulandi), ticari: Boolean(s?.ticari), test: Boolean(h.test), paket: hak.paket, secim: uyelik.bekleyen(h.id), suresiDoldu: hak.suresiDoldu, bitis: h.bitis, takip: h.takip, neden: neden(h, hak), acil: neden(h, hak) === PREMIUM_ALDI }
  }
  const metin = (v: unknown, enCok: number) => { if (typeof v !== 'string' || v.length > enCok) throw new Red(400, 'Geçersiz veri.'); return v.trim() }
  const sayi = (v: unknown, enAz: number, enCok: number) => { if (!Number.isInteger(v) || (v as number) < enAz || (v as number) > enCok) throw new Red(400, `${enAz} ile ${enCok} arasında bir sayı yazın.`); return v as number }

  return async function yonetim(istek: IncomingMessage, y: ServerResponse, yol: string, kim: string) {
    const rol = uyelik.rol(kim)
    if (!rol) throw new Red(403, 'Bu sayfa yalnızca İhracat Ofisim ekibine açık.')
    const yonetici = () => { if (rol !== 'yonetici') throw new Red(403, 'Bunu yalnızca yönetici yapabilir.') }
    const [bolum, id] = yol.slice('/api/yonetim'.length).split('/').slice(1), oku = istek.method === 'GET'

    if (!bolum && oku) return json(y, 200, {
      ben: kim, rol, adimlar: ADIMLAR.map(([, ad]) => ad), adimTurleri: ADIMLAR.map(([t]) => t), asamalar: ASAMALAR, bugun: bugunTr(),
      paketler: Object.fromEntries(Object.entries(PAKETLER).map(([k, p]) => [k, p.ad])), sinirlar: uyelik.sinirlar(),
      musteriler: Object.values(uyelik.hesaplar()).map(ozet).sort((a, b) => b.sonHareket - a.sonHareket),
      odemeler: odemeler.hepsi().map(odemeOzeti),
      ekip: Object.entries(uyelik.calisanlar()).map(([k, c]) => ({ id: k, ...c })),
      kurulum: { eposta: posta.acik, odeme: !odemeler.paytr ? 'yok' : odemeler.paytr.test ? 'deneme' : 'canli', eksik: EKSIK_BILGILER, posta: posta.ozet() },
      // Ödeme ve e-posta ayarını yalnızca yönetici görür; gizli değerler ona da gönderilmez.
      ...(rol === 'yonetici' && { ayar: { ...ayarlar.ozet(), olcum: ayarlar.olcumKaydi, olcumMetni: !!OLCUM_ONAYI.aktarim, tesekkur: { kayit: `${site}/hosgeldiniz`, satis: `${site}/tesekkurler` }, bildirim: `${site}/paytr/bildirim`, denendi: odemeler.hepsi().some((o) => o.test && o.durum === 'odendi') } }),
    })
    if (bolum === 'musteri' && id && oku) {
      const h = uyelik.hesap(id); if (!h) throw new Red(404, 'Müşteri bulunamadı.')
      const adlar = Object.fromEntries([...uyelik.hesapUyeleri(id).map((u) => [u.id, u.ad]), ...Object.entries(uyelik.calisanlar()).map(([k, c]) => [k, c.ad]), ['sistem', 'Sistem']])
      return json(y, 200, {
        ...ozet(h), hak: uyelik.haklar(id), fatura: h.fatura, indirim: h.indirim, adlar, notlar: h.notlar.toReversed(), olaylar: uyelik.olaylar(id).toReversed(),
        uyeler: uyelik.hesapUyeleri(id).map((u) => ({ id: u.id, ad: u.ad, eposta: u.eposta, yetki: u.yetki, sonGiris: u.sonGiris })), odemeler: odemeler.hepsi().filter((o) => o.hesap === id).map(odemeOzeti),
      })
    }
    if (oku) throw new Red(404, 'Bulunamadı.')
    const g = await jsonGovde(istek), islendi = (h: Hesap) => ({ ...h.takip, sonIslem: Date.now() })

    if (bolum === 'musteri' && id) {
      const h = uyelik.hesap(id); if (!h) throw new Red(404, 'Müşteri bulunamadı.')
      if (g.islem === 'not') {
        const m = metin(g.metin, 2000); if (!m) throw new Red(400, 'Not boş olamaz.')
        uyelik.hesapYaz(id, (e) => ({ notlar: [...e.notlar, { t: Date.now(), kim, metin: m }].slice(-300), takip: islendi(e) }))
      } else if (g.islem === 'takip') {
        const asama = ASAMALAR.find((a) => a === g.asama), sorumlu = metin(g.sorumlu, 32), hatirlat = metin(g.hatirlat, 10)
        if (!asama || (sorumlu && !uyelik.rol(sorumlu)) || (hatirlat && !/^\d{4}-\d\d-\d\d$/.test(hatirlat))) throw new Red(400, 'Geçersiz veri.')
        uyelik.hesapYaz(id, () => ({ takip: { asama, sorumlu, hatirlat, sonIslem: Date.now() } }))
      } else if (g.islem === 'paket') {
        if (!paketMi(g.paket) || g.paket === 'deneme') throw new Red(400, 'Paket seçin.')
        uyelik.paketAc(id, kim, g.paket, sayi(g.ay, 1, 36)); uyelik.hesapYaz(id, (e) => ({ takip: islendi(e) }))
      } else if (g.islem === 'uzat') {
        const gun = sayi(g.gun, 1, 90); if (uyelik.haklar(id).paket === 'deneme') throw new Red(409, 'Süren bir paket yok.')
        uyelik.hesapYaz(id, (e) => ({ bitis: e.bitis! + gun * GUN, takip: islendi(e) })); uyelik.olay(id, kim, 'paket-acildi', `süre ${gun} gün uzatıldı`)
      } else if (g.islem === 'paket-bitir') {
        yonetici(); if (h.paket === 'deneme') throw new Red(409, 'Süren bir paket yok.')
        uyelik.hesapYaz(id, (e) => ({ bitis: Date.now(), takip: islendi(e) }))
      } else if (g.islem === 'indirim') {
        const yuzde = sayi(g.yuzde, 0, 90), ay = sayi(g.ay, 1, 12)
        uyelik.hesapYaz(id, () => ({ indirim: yuzde ? { yuzde, bitis: ayEkle(Date.now(), ay) } : null }))
      } else if (g.islem === 'onayla') { const s = uyelik.sahip(id); if (s) uyelik.dogrula(s.id, kim)
      } else if (g.islem === 'sifre') {
        yonetici(); const s = uyelik.sahip(id); if (!s) throw new Red(404, 'Üye bulunamadı.')
        return json(y, 200, { baglanti: `${site}/sifre-yenile?k=${uyelik.belirtecVer(s.id, 'sifre', 48)}` })
      } else if (g.islem === 'test') { yonetici(); uyelik.hesapYaz(id, () => ({ test: g.deger === true }))
      } else if (g.islem === 'sil') { yonetici(); uyelik.hesapSil(id)
      } else throw new Red(400, 'Geçersiz işlem.')
      return json(y, 200, {})
    }
    if (bolum === 'odeme' && id) {
      const o = odemeler.oku(id); if (!o) throw new Red(404, 'Ödeme bulunamadı.')
      if (g.islem === 'fatura') odemeler.yaz(id, { faturaNo: metin(g.faturaNo, 40) })
      // İade yapılmaz. Yalnızca eşleşmeyen ya da çift çekilen ödeme PayTR panelinden geri verilince kapatılır.
      else if (g.islem === 'geri-verildi') { yonetici(); if (o.durum !== 'incele') throw new Red(409, 'Bu ödeme incelemede değil.'); odemeler.yaz(id, { durum: 'iade' }) }
      else throw new Red(400, 'Geçersiz işlem.')
      return json(y, 200, {})
    }
    if (bolum === 'ekip') {
      yonetici()
      const ad = metin(g.id, 32).toLowerCase()
      if (g.islem === 'sil') { if (ad === kim) throw new Red(409, 'Kendi hesabınızı silemezsiniz.'); uyelik.calisanSil(ad); return json(y, 200, {}) }
      if (!AD_KURALI.test(ad)) throw new Red(400, 'Kullanıcı adı 2-32 karakter olmalı; küçük harf (a-z), rakam, - ve _ kullanın.')
      if (ad === kim) throw new Red(409, 'Kendi şifrenizi buradan yenileyemezsiniz.')
      const isim = metin(g.ad, 60); if (!isim) throw new Red(400, 'Ad yazın.')
      return json(y, 200, { sifre: await uyelik.calisanEkle(ad, isim, g.rol === 'yonetici' ? 'yonetici' : 'ekip') })
    }
    if (bolum === 'sinir') {
      yonetici(); if (!paketMi(g.paket)) throw new Red(400, 'Paket seçin.')
      uyelik.sinirYaz(g.paket, { katalog: sayi(g.katalog, 0, 1000), arastirma: sayi(g.arastirma, 0, 1000), kisi: sayi(g.kisi, 1, 100) })
      return json(y, 200, {})
    }
    if (bolum === 'ayar') {
      yonetici()
      if (g.islem === 'paytr') { ayarlar.paytrYaz(g); return json(y, 200, { sorun: await odemeler.dene(ip(istek)) }) }
      if (g.islem === 'paytr-kip') { ayarlar.kip(g.canli === true); return json(y, 200, {}) }
      if (g.islem === 'olcum') { ayarlar.olcumYaz(g); return json(y, 200, {}) }
      if (g.islem === 'olcum-ac') { ayarlar.olcumAc(g.acik === true); return json(y, 200, {}) }
      if (g.islem === 'posta') {
        ayarlar.postaYaz(g)
        const kime = ekipEposta[0], gitti = await posta.hemen({ kime, konu: 'İhracat Ofisim deneme e-postası', metin: 'E-posta gönderimi çalışıyor.' })
        if (gitti) posta.yenidenDene()
        return json(y, 200, { kime, sorun: gitti ? '' : posta.hata || 'Gönderilemedi' })
      }
      if (g.islem === 'posta-gonder') { posta.yenidenDene(); return json(y, 200, {}) }
      throw new Red(400, 'Geçersiz işlem.')
    }
    throw new Red(404, 'Bulunamadı.')
  }
}

/** Süresi yaklaşan ve dolan paketleri müşteriye bir kez hatırlatır. */
export function hatirlat(uyelik: Uyelik, posta: Postaci, site: string, simdi = Date.now()) {
  if (!posta.acik) return
  for (const h of Object.values(uyelik.hesaplar())) {
    const s = uyelik.sahip(h.id), kalan = (h.bitis ?? 0) - simdi
    if (h.paket === 'deneme' || !h.bitis || !s || kalan > 5 * GUN || kalan < -3 * GUN) continue
    const doldu = kalan <= 0, im = `${h.bitis}-${doldu ? 'doldu' : 'yakin'}`
    if (h.hatirlatilan === im) continue
    uyelik.hesapYaz(h.id, () => ({ hatirlatilan: im })); uyelik.olay(h.id, 'sistem', 'hatirlatma', doldu ? 'süre doldu e-postası' : 'süre bitiyor e-postası')
    const ad = PAKETLER[h.paket].ad, gun = new Date(h.bitis).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', year: 'numeric' })
    void posta.gonder({ hesap: h.id, gun: 3, kime: s.eposta, konu: doldu ? `${ad} paketinizin süresi doldu` : `${ad} paketiniz ${gun} tarihinde bitiyor`, metin: `Merhaba ${s.ad},\n\n${doldu ? `${ad} paketinizin süresi doldu. Kayıtlarınız duruyor.` : `${ad} paketiniz ${gun} tarihinde bitiyor.`} Paket kendiliğinden yenilenmez, kartınızdan çekim yapılmaz. Devam etmek için:\n${site}/giris?sonra=paket` })
  }
}
