import { useSyncExternalStore } from 'react'
import { aramaAnahtari, guncelle, sunucudanBaslat, type Durum, type KayitliUrun, type OkumaIsi } from './durum'
import type { PazarKaydi } from './analiz'
import { pdfEkle } from './pdf'
import type { Rubrik } from './puan'
import type { Firma, Kanit, Model, Teknik, Tur, Urun } from './veri'

// Sunucuyla konuşan tek dosya. Yalnızca giriş yapılmışsa kullanılır.
interface Kullanim { harcanan: number; sinir: number }
const BOS_ILERLEME = { arama: 0, sayfa: 0, son: '' }
interface Okuma { ad: string; basladi: number; urunler: OkunanUrun[] }
let s = { okuma: null as Okuma | null, kullanim: { harcanan: 0, sinir: 0 } as Kullanim, ilerleme: BOS_ILERLEME, hata: '', basliyor: false, kayitHatasi: false }
const dinleyen = new Set<() => void>()
const yaz = (degisim: Partial<typeof s>) => { s = { ...s, ...degisim }; dinleyen.forEach((f) => f()) }
export const useSunucu = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => s)

class SunucuHatasi extends Error { kod: number; constructor(kod: number, mesaj: string) { super(mesaj); this.kod = kod } }
async function cagir<T>(yol: string, istek?: RequestInit): Promise<T> {
  const y = await fetch(yol, istek).catch(() => { throw new SunucuHatasi(0, 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.') })
  if (y.status === 401) { location.href = '/giris'; throw new SunucuHatasi(401, 'Oturumunuz kapandı.') }
  const v = await y.json().catch(() => ({}))
  if (!y.ok) throw new SunucuHatasi(y.status, v.hata ?? 'Beklenmeyen bir hata oluştu. Yeniden deneyin.')
  return v as T
}

export interface PazarYaniti { veri: PazarKaydi | null; yakin: { hs: string; dunya: number }[] }
export const pazarGetir = (hs: string) => cagir<PazarYaniti>(`/api/pazar?hs=${encodeURIComponent(hs)}`)
export interface RehberYaniti { tarih: string; tur: boolean; segmentler: { ad: string; ilgi: string; kayit: number; sehirler: [string, number][] }[] }
export const segmentGetir = (ulke: string, urun: { ad: string; hs: string; kullanim: string }) => cagir<RehberYaniti>(`/api/segment?${new URLSearchParams({ ulke, ad: urun.ad.slice(0, 200), hs: urun.hs, kullanim: urun.kullanim.slice(0, 500) })}`)

export async function baglan() {
  const { durum, kullanim } = await cagir<{ durum: Partial<Durum> | null; kullanim: Kullanim }>('/api/durum')
  let bekleyen: Durum | null = null, zaman = 0, yaziyor = false
  async function gonder(kapaniyor = false) {
    clearTimeout(zaman)
    if (!bekleyen || (yaziyor && !kapaniyor)) return
    const d = bekleyen; bekleyen = null; yaziyor = true
    const body = JSON.stringify(d)
    try {
      await cagir('/api/durum', { method: 'PUT', body, keepalive: kapaniyor && body.length < 30_000 })
      if (s.kayitHatasi) yaz({ kayitHatasi: false })
    } catch { bekleyen ??= d; yaz({ kayitHatasi: true }); zaman = window.setTimeout(gonder, 5000) }
    yaziyor = false
    if (bekleyen && !s.kayitHatasi) gonder()
  }
  sunucudanBaslat(durum, (d) => { bekleyen = d; clearTimeout(zaman); zaman = window.setTimeout(gonder, 300) })
  document.addEventListener('visibilitychange', () => { if (document.hidden) gonder(true) })
  yaz({ kullanim })
  if (durum?.is) izle(durum.is)
  if (durum?.okumaIsi) okumayiIzle(durum.okumaIsi).catch(() => { /* okuma yarıda kaldıysa yükleme ekranı yeniden açılır */ })
}

interface OkunanUrun { ad: string; kullanim: string; hs: string; hsAd: string; hsOneri: boolean; alici: string; modeller: Model[]; sayfalar: number[]; ozellikler: { ad: string; deger: string; sayfa: number | null }[] }
interface OkumaYaniti { durum: 'suruyor' | 'bitti' | 'hata'; sonuc: { urunler: OkunanUrun[]; elenen: number }; hata?: string }
/** Kataloğu sunucuya okutur. Okuma sunucuda sürer; sayfa kapanırsa `okumayiIzle` kaldığı yerden devam eder. */
export async function katalogYukle(dosya: File): Promise<Urun[]> {
  const basladi = Date.now()
  yaz({ okuma: { ad: dosya.name, basladi, urunler: [] } })
  try {
    const { id, sayfa } = await cagir<{ id: string; sayfa: number }>('/api/katalog', { method: 'POST', body: dosya })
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
      const yeni: Urun[] = o.sonuc.urunler.filter((u) => u.ozellikler.length || u.kullanim).map((u) => ({ ...u, id: crypto.randomUUID(), katalog: is.ad, sayfa: is.sayfa, elenen: o.sonuc.elenen, ozellikler: u.ozellikler.map((x, i) => ({ ...x, id: `o${i}` })) }))
      if (dosya) yeni.forEach((u) => pdfEkle(u.id, dosya))
      guncelle((d) => ({ okunan: [...d.okunan, ...yeni], okumaIsi: null }))
      return yeni
    }
  } catch (e) {
    if ((e as SunucuHatasi).kod !== 401) guncelle({ okumaIsi: null })
    throw e
  } finally { yaz({ okuma: null }) }
}

export async function arastir(urun: KayitliUrun, ulke: string) {
  if (s.basliyor) return
  yaz({ hata: '', ilerleme: BOS_ILERLEME, basliyor: true })
  try {
    // Karşılaştırma, araştırma anındaki değerlere göre yapılır; sonradan değişen özellik karnede işaretlenir.
    const tanim = { ...urun.tanim!, ozellikler: urun.tanim!.ozellikler.map((o) => ({ ...o, deger: urun.degerler[o.id] ?? '' })) }
    let bilinen: string[] = []
    guncelle((d) => {
      bilinen = d.firmalar.filter((f) => f.ulke === ulke && f.urun[urun.id]).map((f) => `${f.ad} (${f.site})`).slice(-100)
      return { urunler: d.urunler.map((u) => (u.id === urun.id ? { ...u, tanim } : u)) }
    })
    const { id } = await cagir<{ id: string }>('/api/arama', { method: 'POST', body: JSON.stringify({
      urunId: urun.id, ulke, bilinen,
      urun: { ad: urun.ad, kullanim: [urun.kullanim, urun.alici && `Olası alıcılar: ${urun.alici}`].filter(Boolean).join('\n').slice(0, 600), hs: tanim.hs, ozellikler: tanim.ozellikler.filter((o) => o.deger).slice(0, 20).map(({ ad, deger }) => ({ ad, deger })) },
    }) })
    const is = { id, urunId: urun.id, ulke }
    guncelle({ is }); izle(is)
  } catch (e) { yaz({ hata: (e as Error).message }) }
  yaz({ basliyor: false })
}

export interface HamFirma {
  ad: string; sehir: string | null; tur: Tur; site: string; ozet: string; guven: Firma['guven']
  urunPuani: Rubrik; urunNedeni: string; rolPuani: Rubrik; teknik: { ozellik: string; deger: string; uyum: Teknik }[]
  sinyal: string | null; olcek: string | null; eposta: string | null; telefon: string | null; iletisimSayfasi: string | null; kanit: Kanit[]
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
      id, ulke, ad: h.ad, sehir: h.sehir ?? 'Şehir bilinmiyor', tur: h.tur, rolPuan: h.rolPuani, ozet: h.ozet, guven: h.guven, sinyal: h.sinyal ?? onceki?.sinyal ?? null, olcek: h.olcek ?? onceki?.olcek ?? null,
      iletisim: h.eposta || h.telefon || h.iletisimSayfasi ? 'Doğrulanmış kurumsal kanal' : 'Bilinmiyor',
      site: h.site, eposta: h.eposta ?? onceki?.eposta, telefon: h.telefon ?? onceki?.telefon, iletisimSayfasi: h.iletisimSayfasi ?? onceki?.iletisimSayfasi,
      urun: { ...onceki?.urun, [urun.id]: { puan: h.urunPuani, neden: h.urunNedeni, teknik } },
      kanit: [...h.kanit, ...(onceki?.kanit ?? []).filter((k) => !h.kanit.some((y) => y.iddia === k.iddia))],
    }
    if (i < 0) liste.push(firma); else liste[i] = firma
  }
  return liste
}

async function izle(is: NonNullable<Durum['is']>) {
  for (;;) {
    try {
      const a = await cagir<{ durum: 'suruyor' | 'bitti' | 'hata'; ilerleme: typeof BOS_ILERLEME; firmalar: HamFirma[]; hata?: string; kullanim: Kullanim }>(`/api/arama/${is.id}`)
      yaz({ ilerleme: a.ilerleme, kullanim: a.kullanim })
      if (a.durum !== 'suruyor') {
        guncelle((d) => {
          const urun = d.urunler.find((u) => u.id === is.urunId)?.tanim // araştırma sürerken silinmiş olabilir
          return { is: null, ...(urun && a.durum === 'bitti' && { aranan: aramaAnahtari(is.urunId, [is.ulke]), firmalar: birlestir(d.firmalar, a.firmalar, urun, is.ulke) }) }
        })
        return yaz({ hata: a.hata ?? '' })
      }
    } catch (e) {
      const kod = (e as SunucuHatasi).kod
      if (kod === 401) return
      if (kod === 404) { guncelle({ is: null }); return yaz({ hata: (e as Error).message }) }
      // Geçici kopmalarda denemeyi sürdürür; iş sunucuda çalışmaya devam eder.
    }
    await new Promise((c) => setTimeout(c, 2500))
  }
}
