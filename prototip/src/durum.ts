import { useSyncExternalStore } from 'react'
import { FIRMALAR, URUNLER, type Asama, type Firma, type Urun, type UrunId } from './veri'

/** Sayfayı sunucu verdiyse ve API anahtarı varsa gerçek araştırma açıktır; yoksa örnek veri gösterilir. */
export const GERCEK = typeof document !== 'undefined' && document.documentElement.dataset.mod === 'gercek'
export const KULLANICI = typeof document !== 'undefined' ? document.documentElement.dataset.kullanici : undefined

export interface KayitliUrun { id: UrunId; ad: string; hsOnay: boolean; kullanim: string; degerler: Record<string, string>; tanim?: Urun }
export interface Takip { firma: string; urun: UrunId; asama: Asama; notlar: { metin: string; tarih: string }[]; hatirlat: string }
export interface Durum {
  urunler: KayitliUrun[]; secili: UrunId | null; ulkeler: string[]
  aranan: string | null // son tamamlanan aramanın anahtarı
  takip: Takip[]; elenen: { firma: string; urun: UrunId; neden: string }[]
  // Gerçek araştırma: katalogdan okunan, henüz onaylanmamış ürünler; bulunan firmalar; süren iş
  okunan: Urun[]; firmalar: Firma[]; is: { id: string; urunId: UrunId; ulke: string } | null
}

const BOS: Durum = { urunler: [], secili: null, ulkeler: [], aranan: null, takip: [], elenen: [], okunan: [], firmalar: [], is: null }
const ANAHTAR = 'ihracat-prototip-1'

function oku(): Durum {
  try { return { ...BOS, ...JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') } } catch { return BOS }
}
let durum = GERCEK ? BOS : oku()
const dinleyen = new Set<() => void>()
let kaydet = (d: Durum) => {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(d)) } catch { /* kayıt kapalıysa oturum boyunca bellekte kalır */ }
}
/** Gerçek araştırmada veriler tarayıcıda değil sunucuda durur. */
export function sunucudanBaslat(ilk: Partial<Durum> | null, kaydedici: typeof kaydet) {
  durum = { ...BOS, ...ilk }
  kaydet = kaydedici
}

export function guncelle(degisim: Partial<Durum> | ((d: Durum) => Partial<Durum>)) {
  durum = { ...durum, ...(typeof degisim === 'function' ? degisim(durum) : degisim) }
  kaydet(durum)
  dinleyen.forEach((f) => f())
}
export const sifirla = () => guncelle(BOS)
export const firmalar = () => (GERCEK ? durum.firmalar : FIRMALAR)
export const firmaBul = (id: string) => firmalar().find((f) => f.id === id)
export const urunBul = (id: UrunId) => durum.urunler.find((u) => u.id === id)?.tanim ?? durum.okunan.find((u) => u.id === id) ?? URUNLER.find((u) => u.id === id)!
export const useDurum = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, () => durum)

/** Yerel tarih, YYYY-AA-GG */
export function bugun() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const tarihYaz = (t: string) => {
  const [y, a, g] = t.split('-').map(Number)
  return new Date(y, a - 1, g).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
}
export const aramaAnahtari = (urun: UrunId, ulkeler: string[]) => `${urun}:${[...ulkeler].sort().join(',')}`
export const git = (sayfa: string) => { location.hash = sayfa }
