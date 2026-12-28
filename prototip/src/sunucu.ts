import { useSyncExternalStore } from 'react'
import { ARAMA_UCRETLI, aramaAnahtari, durumAl, guncelle, sunucudanBaslat, tamamla, UYE, uzaktanYaz, YALNIZ_GORUR, type AramaIsi, type Durum, type KayitliUrun, type OkumaIsi } from './durum'
import type { PazarKaydi } from './analiz'
import { pdfEkle } from './pdf'
import type { Rubrik } from './puan'
import { uclu } from './uclu'
import { ULKELER, type Firma, type Kanit, type Model, type Eksenler, type Teknik, type Tur, type Urun } from './veri'

// Sunucuyla konuşan tek dosya. Yalnızca giriş yapılmışsa kullanılır.
interface Kullanim { harcanan: number; sinir: number }
export interface AramaIlerlemesi { durum: 'sirada' | 'suruyor'; arama: number; sayfa: number; son: string }
const BOS_ILERLEME = { arama: 0, sayfa: 0, son: '' }
interface Okuma { ad: string; basladi: number; urunler: OkunanUrun[] }
let s = { okuma: null as Okuma | null, kullanim: { harcanan: 0, sinir: 0 } as Kullanim, ilerleme: {} as Record<string, AramaIlerlemesi>, hata: '', basliyor: false, kayitHatasi: false, paketGerek: false }
const dinleyen = new Set<() => void>()
const yaz = (degisim: Partial<typeof s>) => { s = { ...s, ...degisim }; dinleyen.forEach((f) => f()) }
export const useSunucu = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => s)

class SunucuHatasi extends Error { kod: number; yanit: unknown; constructor(kod: number, mesaj: string, yanit?: unknown) { super(mesaj); this.kod = kod; this.yanit = yanit } }
export async function cagir<T>(yol: string, istek?: RequestInit): Promise<T> {
  const y = await fetch(yol, istek).catch(() => { throw new SunucuHatasi(0, 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.') })
  if (y.status === 401) { location.href = '/giris'; throw new SunucuHatasi(401, 'Oturumunuz kapandı.') }
  const v = await y.json().catch(() => ({}))
  if (v.kod === 'sinir' || v.kod === 'paket') yaz({ paketGerek: true })
  if (!y.ok) throw new SunucuHatasi(y.status, v.hata ?? 'Beklenmeyen bir hata oluştu. Yeniden deneyin.', v)
  return v as T
}

/** Karne ve paket sayfasının açıldığını ekibimize bildirir; sonucu beklenmez. */
export const olayBildir = (tur: 'karne' | 'paket-inceledi') => { if (UYE) cagir('/api/olay', { method: 'POST', body: JSON.stringify({ tur }) }).catch(() => { /* yalnızca izleme */ }) }

interface DurumYaniti { durum?: Partial<Durum> | null; surum: string; kullanim?: Kullanim }
export interface PazarYaniti { veri: PazarKaydi | null; yakin: { hs: string; dunya: number }[] }
export const pazarGetir = (hs: string) => cagir<PazarYaniti>(`/api/pazar?hs=${encodeURIComponent(hs)}`)
export interface RehberYaniti { tarih: string; tur: boolean; segmentler: { ad: string; ilgi: string; kayit: number; sehirler: [string, number][] }[] }
export const segmentGetir = (ulke: string, urun: { ad: string; hs: string; kullanim: string }) => cagir<RehberYaniti>(`/api/segment?${new URLSearchParams({ ulke, ad: urun.ad.slice(0, 200), hs: urun.hs, kullanim: urun.kullanim.slice(0, 500) })}`)

export async function baglan() {
  const ilk = await cagir<DurumYaniti>('/api/durum')
  let surum = ilk.surum, bekleyen: Durum | null = null, zaman = 0, yaziyor = false
  /** Başka bir ekip üyesinin değişikliğini bu tarayıcıdakiyle birleştirir. */
  function birlestirUzak(y: DurumYaniti) {
    surum = y.surum
    const gelen = tamamla(y.durum)
    uzaktanYaz(bekleyen ? uclu(temel, durumAl(), gelen) : gelen)
    temel = gelen
    if (bekleyen) bekleyen = durumAl()
    durumAl().isler.forEach(izle)
  }
  async function gonder(kapaniyor = false) {
    clearTimeout(zaman)
    if (!bekleyen || (yaziyor && !kapaniyor)) return
    const d = bekleyen; bekleyen = null; yaziyor = true
    const body = JSON.stringify(d)
    try {
      const y = await cagir<DurumYaniti>('/api/durum', { method: 'PUT', body, headers: { 'x-surum': surum }, keepalive: kapaniyor && body.length < 30_000 })
      surum = y.surum; temel = d
      if (s.kayitHatasi) yaz({ kayitHatasi: false })
    } catch (e) {
      bekleyen ??= d
      if (e instanceof SunucuHatasi && e.kod === 409) birlestirUzak(e.yanit as DurumYaniti)
      else { yaz({ kayitHatasi: true }); zaman = window.setTimeout(gonder, 5000) }
    }
    yaziyor = false
    if (bekleyen && !s.kayitHatasi) gonder()
  }
  async function yokla() {
    if (document.hidden || bekleyen || yaziyor) return
    const y = await cagir<DurumYaniti>(`/api/durum?surum=${surum}`).catch(() => null)
    if (y && y.surum !== surum && !yaziyor) birlestirUzak(y)
  }
  // Yalnızca görme yetkisi olan üyenin seçimleri kaydedilmez.
  sunucudanBaslat(ilk.durum ?? null, (d) => { if (YALNIZ_GORUR) return; bekleyen = d; clearTimeout(zaman); zaman = window.setTimeout(gonder, 300) })
  let temel: Durum = tamamla(ilk.durum)
  document.addEventListener('visibilitychange', () => { if (document.hidden) gonder(true); else yokla() })
  if (UYE) setInterval(yokla, 30_000)
  yaz({ kullanim: ilk.kullanim! })
  durumAl().isler.forEach(izle)
  if (ilk.durum?.okumaIsi && !YALNIZ_GORUR) okumayiIzle(ilk.durum.okumaIsi).catch(() => { /* okuma yarıda kaldıysa yükleme ekranı yeniden açılır */ })
}

interface OkunanUrun { ad: string; kullanim: string; hs: string; hsAd: string; hsOneri: boolean; alici: string; modeller: Model[]; sayfalar: number[]; ozellikler: { ad: string; deger: string; sayfa: number | null }[] }
interface OkumaYaniti { durum: 'suruyor' | 'bitti' | 'hata'; sonuc: { urunler: OkunanUrun[]; elenen: number }; hata?: string }
/** Kataloğu sunucuya okutur. Okuma sunucuda sürer; sayfa kapanırsa `okumayiIzle` kaldığı yerden devam eder. */
export async function katalogYukle(dosya: File): Promise<Urun[]> {
  const basladi = Date.now()
  yaz({ okuma: { ad: dosya.name, basladi, urunler: [] }, paketGerek: false })
  try {
    const { id, sayfa } = await cagir<{ id: string; sayfa: number }>('/api/katalog', { method: 'POST', body: dosya, headers: { 'x-dosya': encodeURIComponent(dosya.name.slice(0, 150)) } })
    const is = { id, ad: dosya.name, sayfa, basladi }
    guncelle({ okumaIsi: is })
    return await okumayiIzle(is, dosya)
  } catch (e) { yaz({ okuma: null }); throw e }
}
async function okumayiIzle(is: OkumaIsi, dosya?: File): Promise<Urun[]> {
  const okuma = { ad: is.ad, basladi: is.basladi, urunler: [] as OkunanUrun[] }
  yaz({ okuma })
  try {
    for (;;) {
      let o: OkumaYaniti
      try { o = await cagir<OkumaYaniti>(`/api/katalog/${is.id}`) } catch (e) {
        if ((e as SunucuHatasi).kod) throw e
        await new Promise((c) => setTimeout(c, 3000)) // bağlantı koptu; okuma sunucuda sürüyor
        continue
      }
      if (o.durum === 'hata') throw new Error(o.hata)
      if (o.durum === 'suruyor') { yaz({ okuma: { ...okuma, urunler: o.sonuc.urunler } }); await new Promise((c) => setTimeout(c, 1000)); continue }
      const yeni: Urun[] = o.sonuc.urunler.filter((u) => u.ozellikler.length || u.kullanim).map((u, n) => ({ ...u, id: `${is.id}-${n}`, katalog: is.ad, sayfa: is.sayfa, elenen: o.sonuc.elenen, ozellikler: u.ozellikler.map((x, i) => ({ ...x, id: `o${i}` })) }))
      if (dosya) yeni.forEach((u) => pdfEkle(u.id, dosya))
      guncelle((d) => ({ okunan: [...d.okunan, ...yeni.filter((u) => !d.okunan.some((x) => x.id === u.id) && !d.urunler.some((x) => x.id === u.id))], okumaIsi: null }))
      return yeni
    }
  } catch (e) {
    if ((e as SunucuHatasi).kod !== 401) guncelle({ okumaIsi: null })
    throw e
  } finally { yaz({ okuma: null }) }
}

/** Kalan araştırma hakkı; sınırsız hesapta null */
export const hakGetir = () => cagir<{ hak: { sinirsiz: boolean; sinir: { arastirma: number }; kullanilan: { arastirma: number } } }>('/api/hesap').then(({ hak }) => (hak.sinirsiz ? null : Math.max(0, hak.sinir.arastirma - hak.kullanilan.arastirma)))
/** Seçilen ülkeleri sunucuya sıraya koydurur; her ülke bir araştırma hakkıdır. */
export async function arastir(urun: KayitliUrun, ulkeler: string[]) {
  if (s.basliyor) return
  yaz({ hata: '', ilerleme: {}, basliyor: true, paketGerek: false })
  try {
    // Karşılaştırma, araştırma anındaki değerlere göre yapılır; sonradan değişen özellik karnede işaretlenir.
    const tanim = { ...urun.tanim!, ozellikler: urun.tanim!.ozellikler.map((o) => ({ ...o, deger: urun.degerler[o.id] ?? '' })) }
    let bilinen: Record<string, string[]> = {}, yeniden: Record<string, string[]> = {}
    guncelle((d) => {
      // Ücretli araştırma ayrı puanları yazmaz; onun kayıtları olduğu gibi kalır.
      const olan = (k: string, eski: boolean) => d.firmalar.filter((f) => f.ulke === k && f.urun[urun.id] && (!ARAMA_UCRETLI && !f.urun[urun.id].eksenler) === eski)
      bilinen = Object.fromEntries(ulkeler.map((k) => [k, olan(k, false).map((f) => `${f.ad} (${f.site})`).slice(-100)]))
      yeniden = Object.fromEntries(ulkeler.map((k) => [k, olan(k, true).flatMap((f) => f.site ?? []).slice(-100)]))
      return { urunler: d.urunler.map((u) => (u.id === urun.id ? { ...u, tanim } : u)) }
    })
    const { isler } = await cagir<{ isler: { id: string; ulke: string }[] }>('/api/arama', { method: 'POST', body: JSON.stringify({
      urunId: urun.id, ulkeler, bilinen, yeniden,
      urun: { ad: urun.ad, kullanim: [urun.kullanim, urun.alici && `Olası alıcılar: ${urun.alici}`].filter(Boolean).join('\n').slice(0, 600), hs: tanim.hs, ozellikler: tanim.ozellikler.filter((o) => o.deger).slice(0, 20).map(({ ad, deger }) => ({ ad, deger })) },
    }) })
    const yeni = isler.map((x) => ({ ...x, urunId: urun.id }))
    guncelle((d) => ({ isler: [...d.isler, ...yeni] })); yeni.forEach(izle)
  } catch (e) { yaz({ hata: (e as Error).message }) }
  yaz({ basliyor: false })
}

export interface HamFirma {
  ad: string; sehir: string | null; tur: Tur; site: string; ozet: string; guven: Firma['guven']
  urunPuani: Rubrik; urunNedeni: string; rolPuani: Rubrik; teknik: { ozellik: string; deger: string; uyum: Teknik }[]
  eksenler?: Eksenler; turler?: Tur[]; alanlar?: string[]; sinyal: string | null; olcek: string | null; eposta: string | null; telefon: string | null; iletisimSayfasi: string | null; kanit: Kanit[]
}
/** Gelen firmaları listeye katar. Aynı site başka bir ürün için de bulunduysa tek firma olarak birleşir. */
export function birlestir(eski: Firma[], gelen: HamFirma[], urun: Urun, ulke: string): Firma[] {
  const liste = [...eski]
  for (const h of gelen) {
    const id = `${ulke.toLowerCase()}-${new URL(h.site).hostname.replace(/^www\./, '')}`
    const teknik = Object.fromEntries(h.teknik.flatMap((t) => {
      const o = urun.ozellikler.find((x) => x.ad.toLocaleLowerCase('tr') === t.ozellik.toLocaleLowerCase('tr'))
      return o ? [[o.id, [t.deger, t.uyum] as [string, Teknik]]] : []
    }))
    const i = liste.findIndex((f) => f.id === id), onceki = liste[i]
    const firma: Firma = {
      id, ulke, ad: h.ad, sehir: h.sehir ?? 'Şehir bilinmiyor', tur: h.tur, ...(h.turler && { turler: h.turler }), ...(h.alanlar && { alanlar: h.alanlar }), rolPuan: h.rolPuani, ozet: h.ozet, guven: h.guven, sinyal: h.sinyal ?? onceki?.sinyal ?? null, olcek: h.olcek ?? onceki?.olcek ?? null,
      iletisim: h.eposta || h.telefon || h.iletisimSayfasi ? 'Doğrulanmış kurumsal kanal' : 'Bilinmiyor',
      site: h.site, eposta: h.eposta ?? onceki?.eposta, telefon: h.telefon ?? onceki?.telefon, iletisimSayfasi: h.iletisimSayfasi ?? onceki?.iletisimSayfasi,
      urun: { ...onceki?.urun, [urun.id]: { puan: h.urunPuani, neden: h.urunNedeni, teknik, ...(h.eksenler && { eksenler: h.eksenler }) } },
      kanit: [...h.kanit, ...(onceki?.kanit ?? []).filter((k) => !h.kanit.some((y) => y.iddia === k.iddia))],
    }
    if (i < 0) liste.push(firma); else liste[i] = firma
  }
  return liste
}

/** Üç ayrı puanı olmayan eski kayıtları yeni sonuç gelince bırakır; takibe alınanlar kalır. */
export function eskileriAt(d: Pick<Durum, 'firmalar' | 'takip'>, urun: string, ulke: string): Firma[] {
  if (ARAMA_UCRETLI) return d.firmalar
  return d.firmalar.flatMap((f) => {
    if (f.ulke !== ulke || !f.urun[urun] || f.urun[urun].eksenler || d.takip.some((t) => t.firma === f.id)) return [f]
    const { [urun]: _, ...kalan } = f.urun
    return Object.keys(kalan).length ? [{ ...f, urun: kalan }] : []
  })
}

const izlenen = new Set<string>()
const hataEkle = (ulke: string, hata: string) => yaz({ hata: [s.hata, `${ULKELER.find((u) => u.kod === ulke)?.ad ?? ulke}: ${hata}`].filter(Boolean).join(' ') })
async function izle(is: AramaIsi) {
  if (izlenen.has(is.id)) return
  izlenen.add(is.id)
  for (;;) {
    try {
      const a = await cagir<{ durum: AramaIlerlemesi['durum'] | 'bitti' | 'hata'; ilerleme: typeof BOS_ILERLEME; firmalar: HamFirma[]; hata?: string; kullanim: Kullanim }>(`/api/arama/${is.id}`)
      yaz({ kullanim: a.kullanim })
      if (a.durum === 'sirada' || a.durum === 'suruyor') yaz({ ilerleme: { ...s.ilerleme, [is.id]: { ...a.ilerleme, durum: a.durum } } })
      else {
        guncelle((d) => {
          const urun = d.urunler.find((u) => u.id === is.urunId)?.tanim // araştırma sürerken silinmiş olabilir
          return { isler: d.isler.filter((x) => x.id !== is.id), ...(urun && a.durum === 'bitti' && { arananlar: [...new Set([...d.arananlar, aramaAnahtari(is.urunId, [is.ulke])])], firmalar: birlestir(a.firmalar.length ? eskileriAt(d, is.urunId, is.ulke) : d.firmalar, a.firmalar, urun, is.ulke) }) }
        })
        return a.hata ? hataEkle(is.ulke, a.hata) : undefined
      }
    } catch (e) {
      const kod = (e as SunucuHatasi).kod
      if (kod === 401) return
      if (kod === 404) { guncelle((d) => ({ isler: d.isler.filter((x) => x.id !== is.id) })); return hataEkle(is.ulke, (e as Error).message) }
      // Geçici kopmalarda denemeyi sürdürür; iş sunucuda çalışmaya devam eder.
    }
    await new Promise((c) => setTimeout(c, 2500))
  }
}
