import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Depo } from './depo.ts'
import { Red } from './http.ts'
import type { Oturum } from './oturum.ts'
import { ayEkle, PAKETLER, pencere, SINIRLAR, type Donem, type PaketId, type Sinir } from './paketler.ts'

export type Yetki = 'sahip' | 'duzenler' | 'gorur'
export type Rol = 'yonetici' | 'ekip'
type BelirtecTuru = 'dogrula' | 'sifre'
export interface Uye {
  id: string; eposta: string; ad: string; telefon: string; hesap: string; yetki: Yetki
  kayit: number; dogrulandi: number | null; sonGiris: number | null
  onay: { surum: string; t: number } | null; ticari: number | null
  hosgeldin?: number // hoş geldiniz e-postasının kutuya konduğu an
  belirtec?: Partial<Record<BelirtecTuru, { ozet: string; bitis: number }>>
}
export interface Calisan { ad: string; rol: Rol; eklendi: number } // İhracat Ofisim ekibi
export interface Fatura { unvan: string; vergiDairesi: string; vergiNo: string; adres: string }
export const ASAMALAR = ['Aranmadı', 'Ulaşılamadı', 'Görüşüldü', 'Teklif verildi', 'Kazanıldı', 'Vazgeçti'] as const
export type OlayTuru = 'kayit' | 'dogrulandi' | 'giris' | 'katalog' | 'katalog-bitti' | 'katalog-hata' | 'urun' | 'arastirma' | 'arastirma-bitti' | 'arastirma-hata' | 'karne' | 'takip'
  | 'paket-inceledi' | 'talep' | 'deneme' | 'odeme-basladi' | 'odeme-tamam' | 'odeme-hata' | 'paket-acildi' | 'sinir' | 'davet' | 'katildi' | 'hatirlatma' | 'eposta'
export interface Olay { t: number; tur: OlayTuru; detay: string; kim: string }
export interface Hesap {
  id: string; firma: string; kayit: number; ilgi: PaketId | null
  paket: PaketId; baslangic: number; bitis: number | null
  indirim: { yuzde: number; bitis: number } | null; fatura: Fatura | null
  ilk: Partial<Record<OlayTuru, number>>; son: Partial<Record<OlayTuru, number>>; sonHareket: number
  takip: { asama: (typeof ASAMALAR)[number]; sorumlu: string; hatirlat: string; sonIslem: number }
  notlar: { t: number; kim: string; metin: string }[]
  davetler: { id: string; eposta: string; yetki: 'duzenler' | 'gorur'; ozet: string; bitis: number }[]
  hatirlatilan?: string
  secim?: PaketId | null // kayıtta seçilen, henüz ödenmemiş paket; doluyken portal kapalıdır (kullanıcı kararı)
  test?: boolean // ekibin denemeleri; sayılara katılmaz, deneme kipinde ödeme yapabilir
}
interface Hak { id: string; tur: 'katalog' | 'arastirma'; t: number; bitti: boolean }
export interface HakOzeti { paket: PaketId; ad: string; sinirsiz: boolean; bitis: number | null; suresiDoldu: boolean; sinir: Sinir; kullanilan: { katalog: number; arastirma: number }; yenilenme: number | null }

const GUN = 864e5
const ozetle = (gizli: string) => createHash('sha256').update(gizli).digest('hex')
const esit = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
export const epostaDuzelt = (e: string) => e.trim().toLowerCase()
export const epostaMi = (e: string) => e.length <= 100 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e)
const SIRA: PaketId[] = ['deneme', 'basic', 'plus', 'premium']

export class Uyelik {
  private depo: Depo; private oturum: Oturum
  constructor(depo: Depo, oturum: Oturum) { this.depo = depo; this.oturum = oturum }

  // --- Kayıtlar. Okuma ile yazma arasında await olmamalı: tek süreçte bu, işlemi bölünmez yapar. ---
  uyeler() { return this.depo.oku<Record<string, Uye>>('uyeler.json', {}) }
  hesaplar() { return this.depo.oku<Record<string, Hesap>>('hesaplar.json', {}) }
  calisanlar() { return this.depo.oku<Record<string, Calisan>>('calisanlar.json', {}) }
  uye(id: string): Uye | null { const u = this.uyeler(); return Object.hasOwn(u, id) ? u[id] : null }
  hesap(id: string): Hesap | null { const h = this.hesaplar(); return Object.hasOwn(h, id) ? h[id] : null }
  rol(id: string): Rol | null { const c = this.calisanlar(); return Object.hasOwn(c, id) ? c[id].rol : null }
  uyeYaz(id: string, degisim: (u: Uye) => Partial<Uye>) {
    const hepsi = this.uyeler(); if (!Object.hasOwn(hepsi, id)) throw new Red(404, 'Üye bulunamadı.')
    hepsi[id] = { ...hepsi[id], ...degisim(hepsi[id]) }; this.depo.yaz('uyeler.json', hepsi); return hepsi[id]
  }
  hesapYaz(id: string, degisim: (h: Hesap) => Partial<Hesap>) {
    const hepsi = this.hesaplar(); if (!Object.hasOwn(hepsi, id)) throw new Red(404, 'Müşteri bulunamadı.')
    hepsi[id] = { ...hepsi[id], ...degisim(hepsi[id]) }; this.depo.yaz('hesaplar.json', hepsi); return hepsi[id]
  }
  epostadan(eposta: string) { return Object.values(this.uyeler()).find((u) => u.eposta === eposta) ?? null }
  hesapUyeleri(hesap: string) { return Object.values(this.uyeler()).filter((u) => u.hesap === hesap) }
  sahip(hesap: string) { return this.hesapUyeleri(hesap).find((u) => u.yetki === 'sahip') ?? null }

  /** Giriş yapan kişinin verisine bakacağı firma hesabı. Sunucuda elle açılmış eski kullanıcıların kaydı yoktur, kendi adlarıyla sınırsız çalışırlar. */
  kimlik(kim: string): { hesap: string; yetki: Yetki; uye: Uye | null; rol: Rol | null } {
    const uye = this.uye(kim)
    if (!uye) return { hesap: kim, yetki: 'sahip', uye: null, rol: this.rol(kim) }
    // Paket çoklu kullanıcıyı kapsamıyorsa ekip üyeleri kaydı görür ama değiştiremez.
    const yetki = uye.yetki !== 'sahip' && this.haklar(uye.hesap).sinir.kisi < 2 ? 'gorur' : uye.yetki
    return { hesap: uye.hesap, yetki, uye, rol: null }
  }

  // --- Kayıt ve şifre ---
  private yeniId() { return `u${randomBytes(8).toString('hex')}` }
  /** Adres kayıtlıysa null döner ve var olan hesaba dokunmaz: doğrulanmamış hesap da kullanımdadır. */
  async kaydet(g: { ad: string; firma: string; eposta: string; telefon: string; sifre: string; surum: string; ticari: boolean; ilgi: PaketId | null }): Promise<Uye | null> {
    if (this.epostadan(g.eposta)) return null
    const id = this.yeniId()
    await this.oturum.sifreYaz(id, g.sifre)
    if (this.epostadan(g.eposta)) { this.oturum.sil(id); return null } // aynı anda iki kayıt
    const simdi = Date.now(), uyeler = this.uyeler(), hesaplar = this.hesaplar()
    const uye: Uye = { id, eposta: g.eposta, ad: g.ad, telefon: g.telefon, hesap: id, yetki: 'sahip', kayit: simdi, dogrulandi: null, sonGiris: null, onay: { surum: g.surum, t: simdi }, ticari: g.ticari ? simdi : null }
    this.depo.yaz('uyeler.json', { ...uyeler, [id]: uye })
    const h: Hesap = {
      id, firma: g.firma, kayit: simdi, ilgi: g.ilgi, paket: 'deneme', baslangic: simdi, bitis: null, secim: g.ilgi, indirim: null, fatura: null, ilk: {}, son: {}, sonHareket: simdi,
      takip: { asama: 'Aranmadı', sorumlu: '', hatirlat: '', sonIslem: 0 }, notlar: [], davetler: [],
    }
    this.depo.yaz('hesaplar.json', { ...hesaplar, [id]: h })
    this.olay(id, id, 'kayit', g.ilgi ? `${PAKETLER[g.ilgi].ad} ile ilgileniyor` : '')
    return uye
  }
  belirtecVer(id: string, tur: BelirtecTuru, saat: number) {
    const gizli = randomBytes(24).toString('base64url')
    this.uyeYaz(id, (u) => ({ belirtec: { ...u.belirtec, [tur]: { ozet: ozetle(gizli), bitis: Date.now() + saat * 3600_000 } } }))
    return `${id}.${gizli}`
  }
  belirtec(tur: BelirtecTuru, deger: string): Uye | null {
    const [id, gizli] = deger.split('.'), u = this.uye(id ?? ''), b = u?.belirtec?.[tur]
    return u && b && gizli && b.bitis > Date.now() && esit(b.ozet, ozetle(gizli)) ? u : null
  }
  dogrula(id: string, kim = id) {
    const u = this.uye(id)
    if (!u || u.dogrulandi) return
    this.uyeYaz(id, (x) => ({ dogrulandi: Date.now(), belirtec: { ...x.belirtec, dogrula: undefined } }))
    this.olay(u.hesap, kim, 'dogrulandi', kim === id ? '' : 'ekip onayladı')
  }
  /** Bağlantıya ulaşan kişi e-posta adresinin de sahibidir; şifre yenilenince adres doğrulanmış sayılır. */
  async sifreYenile(u: Uye, sifre: string) {
    this.uyeYaz(u.id, (x) => ({ belirtec: { ...x.belirtec, sifre: undefined } })) // önce bağlantı geçersizleşir, iki kez kullanılamaz
    await this.oturum.sifreYaz(u.id, sifre)
    this.dogrula(u.id)
  }
  girisYapti(id: string) {
    const u = this.uye(id)
    if (!u) return
    this.uyeYaz(id, () => ({ sonGiris: Date.now() }))
    this.olay(u.hesap, id, 'giris', '')
  }

  // --- Paket ve sınırlar ---
  sinirlar(): Record<PaketId, Sinir> { return { ...SINIRLAR, ...this.depo.oku<Partial<Record<PaketId, Sinir>>>('sinirlar.json', {}) } }
  sinirYaz(paket: PaketId, s: Sinir) { this.depo.yaz('sinirlar.json', { ...this.depo.oku('sinirlar.json', {}), [paket]: s }) }
  private hakListesi(hesap: string) { return this.depo.oku<Hak[]>(`hak/${hesap}.json`, []) }

  haklar(hesapId: string, simdi = Date.now()): HakOzeti {
    const h = this.hesap(hesapId)
    if (!h) return { paket: 'premium', ad: 'Sınırsız', sinirsiz: true, bitis: null, suresiDoldu: false, sinir: { katalog: Infinity, arastirma: Infinity, kisi: 1 }, kullanilan: { katalog: 0, arastirma: 0 }, yenilenme: null }
    const suresiDoldu = h.paket !== 'deneme' && (h.bitis ?? 0) <= simdi, paket = suresiDoldu ? 'deneme' : h.paket
    const p = paket === 'deneme' ? null : pencere(h.baslangic, simdi)
    const liste = this.hakListesi(hesapId).filter((x) => !p || x.t >= p.bas), say = (tur: Hak['tur']) => liste.filter((x) => x.tur === tur).length
    return { paket, ad: PAKETLER[paket].ad, sinirsiz: false, bitis: h.bitis, suresiDoldu, sinir: this.sinirlar()[paket], kullanilan: { katalog: say('katalog'), arastirma: say('arastirma') }, yenilenme: p && p.son < h.bitis! ? p.son : null }
  }
  /** Plus özellikleri açık mı? `hesap`, api() yollarına gelen `kim` değeridir. */
  plusVar(hesap: string) { const h = this.haklar(hesap); return h.sinirsiz || h.paket === 'plus' || h.paket === 'premium' }

  /** Kayıtta paket seçen, paketi ödeyene ya da kendisi ücretsiz denemeyi başlatana kadar iş başlatamaz. */
  bekleyen(hesap: string) { const h = this.hesap(hesap); return h?.paket === 'deneme' ? h.secim ?? null : null }
  denemeBaslat(hesap: string, kim: string) { if (!this.bekleyen(hesap)) return; this.hesapYaz(hesap, () => ({ secim: null })); this.olay(hesap, kim, 'deneme', '') }
  private basladiMi(hesap: string) { const p = this.bekleyen(hesap); if (p) throw new Red(402, `${PAKETLER[p].ad} paketinizin ödemesi tamamlanmadı. Ödemeyi yapın ya da ücretsiz denemeyi başlatın.`, 'paket') }

  /** İş başlarken bir hak ayırır. Teknik hatada ya da sonuç çıkmazsa `birak` ile geri verilir. */
  ayir(hesap: string, kim: string, tur: Hak['tur']): { tamam(): void; birak(): void } {
    this.basladiMi(hesap)
    const h = this.haklar(hesap)
    if (h.sinirsiz) return { tamam() {}, birak() {} }
    if (h.kullanilan[tur] >= h.sinir[tur]) {
      this.olay(hesap, kim, 'sinir', tur === 'katalog' ? 'katalog hakkı doldu' : 'araştırma hakkı doldu')
      const ne = tur === 'katalog' ? 'katalog okuma' : 'firma araştırması'
      throw new Red(402, h.suresiDoldu ? 'Paketinizin süresi doldu. Kayıtlarınız duruyor; yeni işlem için paketinizi yenileyin.'
        : h.paket === 'deneme' ? `Ücretsiz denemedeki ${ne} hakkınızı kullandınız. Devam etmek için bir paket seçin.`
        : `Bu ayki ${h.sinir[tur]} ${ne} hakkınız doldu.${h.yenilenme ? ` Hakkınız ${new Date(h.yenilenme).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })} tarihinde yenilenir.` : ''}`, 'sinir')
    }
    const id = randomUUID(), yol = `hak/${hesap}.json`
    this.depo.yaz(yol, [...this.hakListesi(hesap), { id, tur, t: Date.now(), bitti: false } satisfies Hak])
    return {
      tamam: () => this.depo.yaz(yol, this.hakListesi(hesap).map((x) => (x.id === id ? { ...x, bitti: true } : x))),
      birak: () => this.depo.yaz(yol, this.hakListesi(hesap).filter((x) => x.id !== id)),
    }
  }
  /** Birden çok hakkı birlikte ayırır; hepsine yetmiyorsa hiçbirini ayırmaz. */
  ayirCok(hesap: string, kim: string, tur: Hak['tur'], adet: number) {
    this.basladiMi(hesap)
    const h = this.haklar(hesap), kalan = h.sinir[tur] - h.kullanilan[tur]
    if (kalan > 0 && kalan < adet) {
      this.olay(hesap, kim, 'sinir', `${adet} hak istedi, ${kalan} hakkı var`)
      throw new Red(402, `${adet} ülke seçtiniz, ${kalan} araştırma hakkınız kaldı. Her ülke bir haktır; ${kalan === 1 ? 'tek ülke' : `en çok ${kalan} ülke`} seçin ya da paketinizi büyütün.`, 'sinir')
    }
    return Array.from({ length: adet }, () => this.ayir(hesap, kim, tur))
  }
  /** Sunucu kapanınca yarıda kalan işlerin hakkı geri verilir. Yalnızca açılışta çağrılır. */
  yaridaKalanlar() {
    for (const hesap of this.depo.liste('hak')) {
      const l = this.hakListesi(hesap)
      if (l.some((x) => !x.bitti)) this.depo.yaz(`hak/${hesap}.json`, l.filter((x) => x.bitti))
    }
  }
  /** Süren daha yüksek paket varken alt pakete geçilmez. */
  alinabilir(hesap: string, paket: PaketId) { const h = this.haklar(hesap); return h.sinirsiz || SIRA.indexOf(paket) >= SIRA.indexOf(h.paket) }
  /** Aynı paket süreye eklenir. Üst pakete geçişte kalan süre, fiyat oranında gün olarak eklenir. */
  paketAc(hesap: string, kim: string, paket: PaketId, ay: number) {
    const simdi = Date.now()
    const h = this.hesapYaz(hesap, (e) => {
      const suren = e.paket !== 'deneme' && (e.bitis ?? 0) > simdi
      if (suren && e.paket === paket) return { bitis: ayEkle(e.bitis!, ay), secim: null, hatirlatilan: undefined }
      const oran = suren ? Math.min(1, PAKETLER[e.paket].ay! / PAKETLER[paket].ay!) : 0
      return { paket, secim: null, baslangic: simdi, bitis: ayEkle(simdi, ay) + (oran ? Math.ceil((e.bitis! - simdi) * oran / GUN) * GUN : 0), hatirlatilan: undefined }
    })
    this.olay(hesap, kim, 'paket-acildi', `${PAKETLER[paket].ad}, ${ay} ay`)
    return h
  }
  fiyatIndirimi(hesap: string) { const i = this.hesap(hesap)?.indirim; return i && i.bitis > Date.now() ? i.yuzde : 0 }

  // --- Hareketler ---
  olaylar(hesap: string) { return this.depo.oku<Olay[]>(`olay/${hesap}.json`, []) }
  olay(hesap: string, kim: string, tur: OlayTuru, detay: string) {
    if (!this.hesap(hesap)) return
    const t = Date.now(), liste = this.olaylar(hesap), son = liste.at(-1)
    // Sayfa yenileme gibi tekrarlar tek satır kalır.
    if (son?.tur === tur && son.detay === detay && son.kim === kim && t - son.t < 30 * 60_000) return
    this.depo.yaz(`olay/${hesap}.json`, [...liste, { t, tur, detay: detay.slice(0, 200), kim }].slice(-500))
    this.hesapYaz(hesap, (h) => ({ ilk: { ...h.ilk, [tur]: h.ilk[tur] ?? t }, son: { ...h.son, [tur]: t }, ...(kim !== 'sistem' && !this.rol(kim) && { sonHareket: t }) }))
  }
  /** Hareketler ve notlar en çok 2 yıl saklanır (aydınlatma metnindeki süre). */
  eskileriSil(simdi = Date.now()) {
    const sinir = ayEkle(simdi, -24)
    for (const h of Object.values(this.hesaplar())) {
      const l = this.olaylar(h.id)
      if (l.some((o) => o.t < sinir)) this.depo.yaz(`olay/${h.id}.json`, l.filter((o) => o.t >= sinir))
      if (h.notlar.some((n) => n.t < sinir)) this.hesapYaz(h.id, (e) => ({ notlar: e.notlar.filter((n) => n.t >= sinir) }))
    }
  }
  /** Kaydedilen duruma bakarak ürün onayı ve takibe almayı işler; tarayıcının ayrıca bildirmesi gerekmez. */
  durumDegisti(hesap: string, kim: string, eski: unknown, yeni: unknown) {
    const dizi = (d: unknown, ad: string) => { const l = (d as Record<string, unknown> | null)?.[ad]; return Array.isArray(l) ? l.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object') : [] }
    const kendi = (d: unknown) => dizi(d, 'urunler').filter((u) => u.tanim)
    const onceki = new Set(kendi(eski).map((u) => u.id)), kendiler = new Set(kendi(yeni).map((u) => u.id))
    for (const u of kendi(yeni)) if (!onceki.has(u.id)) this.olay(hesap, kim, 'urun', String(u.ad ?? ''))
    const anahtar = (t: Record<string, unknown>) => `${t.firma} ${t.urun}`, vardi = new Set(dizi(eski, 'takip').map(anahtar))
    const eklenen = dizi(yeni, 'takip').filter((t) => kendiler.has(t.urun) && !vardi.has(anahtar(t))).length
    if (eklenen) this.olay(hesap, kim, 'takip', `${eklenen} firma`)
  }

  // --- Müşterinin ekip üyeleri ---
  davetEt(hesapId: string, kim: string, eposta: string, yetki: 'duzenler' | 'gorur') {
    const h = this.hesap(hesapId), hak = this.haklar(hesapId)
    if (!h || hak.sinir.kisi < 2) throw new Red(402, 'Ekip üyesi eklemek Plus paketinde açılır.', 'paket')
    const suren = h.davetler.filter((d) => d.bitis > Date.now() && d.eposta !== eposta)
    if (this.hesapUyeleri(hesapId).length + suren.length >= hak.sinir.kisi) throw new Red(402, `Paketiniz ${hak.sinir.kisi} kişiyi kapsıyor.`, 'sinir')
    if (this.epostadan(eposta)) throw new Red(409, 'Bu e-posta adresiyle açılmış bir hesap var. Başka bir adres yazın.')
    const gizli = randomBytes(24).toString('base64url'), id = randomUUID()
    this.hesapYaz(hesapId, () => ({ davetler: [...suren, { id, eposta, yetki, ozet: ozetle(gizli), bitis: Date.now() + 7 * GUN }] }))
    this.olay(hesapId, kim, 'davet', eposta)
    return `${hesapId}.${gizli}`
  }
  davet(deger: string) {
    const [id, gizli] = deger.split('.'), h = this.hesap(id ?? '')
    const d = gizli ? h?.davetler.find((x) => x.bitis > Date.now() && esit(x.ozet, ozetle(gizli))) : undefined
    return h && d ? { h, d } : null
  }
  async davetKabul(deger: string, ad: string, sifre: string, surum: string): Promise<Uye | null> {
    const v = this.davet(deger)
    if (!v || this.epostadan(v.d.eposta)) return null
    if (this.hesapUyeleri(v.h.id).length >= this.haklar(v.h.id).sinir.kisi) throw new Red(402, 'Firmanızın paketi daha fazla kişiyi kapsamıyor.')
    this.hesapYaz(v.h.id, (h) => ({ davetler: h.davetler.filter((d) => d.id !== v.d.id) })) // davet bir kez kullanılır
    const id = this.yeniId(), t = Date.now()
    await this.oturum.sifreYaz(id, sifre)
    const uye: Uye = { id, eposta: v.d.eposta, ad, telefon: '', hesap: v.h.id, yetki: v.d.yetki, kayit: t, dogrulandi: t, sonGiris: null, onay: { surum, t }, ticari: null }
    this.depo.yaz('uyeler.json', { ...this.uyeler(), [id]: uye })
    this.olay(v.h.id, id, 'katildi', uye.eposta)
    return uye
  }
  uyeCikar(hesap: string, id: string) {
    const u = this.uye(id)
    if (!u || u.hesap !== hesap || u.yetki === 'sahip') throw new Red(404, 'Üye bulunamadı.')
    const { [id]: _, ...kalan } = this.uyeler()
    this.depo.yaz('uyeler.json', kalan); this.oturum.sil(id)
  }

  /** Müşterinin bütün kayıtlarını siler. Ödeme kayıtları yasal saklama süresi nedeniyle kalır. */
  hesapSil(hesap: string) {
    if (!this.hesap(hesap)) throw new Red(404, 'Müşteri bulunamadı.')
    const kalan = Object.fromEntries(Object.entries(this.uyeler()).filter(([id, u]) => { if (u.hesap !== hesap) return true; this.oturum.sil(id); return false }))
    this.depo.yaz('uyeler.json', kalan)
    const { [hesap]: _, ...hesaplar } = this.hesaplar()
    this.depo.yaz('hesaplar.json', hesaplar)
    for (const a of this.depo.liste('arama')) if (this.depo.oku<{ kim?: string }>(`arama/${a}.json`, {}).kim === hesap) this.depo.sil(`arama/${a}.json`)
    for (const k of ['durum', 'hak', 'olay']) this.depo.sil(`${k}/${hesap}.json`)
  }

  // --- İhracat Ofisim ekibi ---
  async calisanEkle(ad: string, isim: string, rol: Rol) {
    if (this.oturum.var(ad) && !this.rol(ad)) throw new Red(409, 'Bu ad kullanılıyor.')
    const sifre = await this.oturum.sifreVer(ad)
    const hepsi = this.calisanlar()
    this.depo.yaz('calisanlar.json', { ...hepsi, [ad]: { ad: isim, rol, eklendi: hepsi[ad]?.eklendi ?? Date.now() } })
    return sifre
  }
  calisanSil(ad: string) {
    const { [ad]: silinen, ...kalan } = this.calisanlar()
    if (!silinen) throw new Red(404, 'Bulunamadı.')
    if (!Object.values(kalan).some((c) => c.rol === 'yonetici')) throw new Red(409, 'Son yönetici silinemez.')
    this.depo.yaz('calisanlar.json', kalan); this.oturum.sil(ad)
  }
}

export const DONEM_AY: Record<Donem, number> = { ay: 1, yil: 12 }
