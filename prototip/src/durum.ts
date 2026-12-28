import { useSyncExternalStore } from 'react'
import { FIRMALAR, ULKELER, URUNLER, type Asama, type Firma, type Urun, type UrunId } from './veri'

/** Sunucu, sayfayı verirken giriş yapan kullanıcıyı ve firma araştırmasının açık olup olmadığını yazar. Tek başına açılan dosyada ikisi de yoktur. */
const kok = typeof document !== 'undefined' ? document.documentElement.dataset : {}
export const KULLANICI = kok.kullanici
export const ARAMA_VAR = kok.arama === 'var' || kok.arama === 'ucretli'
export const ARAMA_UCRETLI = kok.arama === 'ucretli' // Claude API anahtarı tanımlıysa

export const PLUS_VAR = !KULLANICI || kok.plus === 'var' // Plus ve Premium özellikleri
export const UYE = kok.uye === 'var' // kendi e-postasıyla kayıt olmuş müşteri
export const ODEME_BEKLIYOR = kok.odeme === 'bekliyor' // kayıtta paket seçti; ödeyene ya da denemeyi başlatana kadar yalnızca paket sayfası açık
export const YALNIZ_GORUR = kok.yetki === 'gorur'
export const EKIP = kok.ekip === 'var' // İhracat Ofisim çalışanı

export interface KayitliUrun { id: UrunId; ad: string; hsOnay: boolean; kullanim: string; alici?: string; degerler: Record<string, string>; tanim?: Urun } // tanim: kullanıcının kendi kataloğundan okunan ürün; örnek ürünlerde yoktur
export interface Takip { firma: string; urun: UrunId; asama: Asama; notlar: { metin: string; tarih: string }[]; hatirlat: string }
export interface OkumaIsi { id: string; ad: string; sayfa: number; basladi: number }
/** Sunucuda süren ya da sırada bekleyen, tek ülkelik araştırma */
export interface AramaIsi { id: string; urunId: UrunId; ulke: string }
export interface Durum {
  urunler: KayitliUrun[]; secili: UrunId | null; ulkeler: string[]
  aranan: string | null // son tamamlanan aramanın anahtarı
  takip: Takip[]; elenen: { firma: string; urun: UrunId; neden: string }[]
  // Kullanıcının kendi ürünleri: katalogdan okunan, henüz onaylanmamış ürünler; bulunan firmalar; süren iş
  okunan: Urun[]; firmalar: Firma[]; isler: AramaIsi[]
  arananlar: string[] // kendi ürünlerinde tamamlanan araştırmalar; her ülke ayrı anahtardır
  analizUlke: string | null; hsSecim: Record<UrunId, string> // Plus analizinde açık ülke; HS kodu istatistikte olmayan ürün için seçilen yakın kod
  okumaIsi: OkumaIsi | null // sunucuda süren katalog okuması; sayfa kapanıp açılsa da izlenir
}

/** 0.5.1 ve öncesinin kaydında süren araştırma tek başına `is` alanındaydı. */
export const tamamla = (d: Partial<Durum> | null | undefined): Durum => {
  const { is, ...kalan } = (d ?? {}) as Partial<Durum> & { is?: AramaIsi | null }
  return { ...BOS, ...(is && { isler: [is] }), ...kalan }
}
export const BOS: Durum = { urunler: [], secili: null, ulkeler: [], aranan: null, takip: [], elenen: [], okunan: [], firmalar: [], isler: [], arananlar: [], okumaIsi: null, analizUlke: null, hsSecim: {} }
const ANAHTAR = 'ihracat-prototip-1'

function oku(): Durum {
  try { return tamamla(JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}')) } catch { return BOS }
}
let durum = KULLANICI ? BOS : oku()
const dinleyen = new Set<() => void>()
let kaydet = (d: Durum) => {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(d)) } catch { /* kayıt kapalıysa oturum boyunca bellekte kalır */ }
}
/** Giriş yapan kullanıcının verileri tarayıcıda değil sunucuda durur. Sunucuda kayıt yoksa tarayıcıdaki eski kayıt taşınır. */
export function sunucudanBaslat(ilk: Partial<Durum> | null, kaydedici: typeof kaydet) {
  durum = ilk ? tamamla(ilk) : oku()
  kaydet = kaydedici
  if (!ilk && durum.urunler.length) { kaydet(durum); try { localStorage.removeItem(ANAHTAR) } catch { /* kayıt kapalı */ } }
}

export const durumAl = () => durum
/** Sunucudan gelen yeni kaydı gösterir; yeniden kaydetmez. */
export function uzaktanYaz(d: Partial<Durum> | null) { durum = tamamla(d); dinleyen.forEach((f) => f()) }

export function guncelle(degisim: Partial<Durum> | ((d: Durum) => Partial<Durum>)) {
  durum = { ...durum, ...(typeof degisim === 'function' ? degisim(durum) : degisim) }
  kaydet(durum)
  dinleyen.forEach((f) => f())
}
export const sifirla = () => guncelle(BOS)
export const firmalar = () => [...FIRMALAR, ...durum.firmalar]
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
/** Örnek firmalar yalnızca bazı ülkelerde vardır; kendi ürününde bütün ülkeler araştırılabilir. */
export const gecerliUlkeler = (urun: KayitliUrun | undefined, ulkeler: string[]) =>
  ulkeler.filter((k) => ULKELER.some((u) => u.kod === k && (urun?.tanim || u.firmaVar)))
export const git = (sayfa: string) => { location.hash = sayfa }
