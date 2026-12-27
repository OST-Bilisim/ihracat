import { useSyncExternalStore } from 'react'
import type { Asama, UrunId } from './veri'

export interface KayitliUrun { id: UrunId; ad: string; hsOnay: boolean; kullanim: string; degerler: Record<string, string> }
export interface Takip { firma: string; urun: UrunId; asama: Asama; notlar: { metin: string; tarih: string }[]; hatirlat: string }
export interface Durum {
  urunler: KayitliUrun[]; secili: UrunId | null; ulkeler: string[]
  aranan: string | null // son tamamlanan aramanın anahtarı
  takip: Takip[]; elenen: { firma: string; urun: UrunId; neden: string }[]
}

const BOS: Durum = { urunler: [], secili: null, ulkeler: [], aranan: null, takip: [], elenen: [] }
const ANAHTAR = 'ihracat-prototip-1'

function oku(): Durum {
  try { return { ...BOS, ...JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') } } catch { return BOS }
}
let durum = oku()
const dinleyen = new Set<() => void>()

export function guncelle(degisim: Partial<Durum> | ((d: Durum) => Partial<Durum>)) {
  durum = { ...durum, ...(typeof degisim === 'function' ? degisim(durum) : degisim) }
  try { localStorage.setItem(ANAHTAR, JSON.stringify(durum)) } catch { /* kayıt kapalıysa oturum boyunca bellekte kalır */ }
  dinleyen.forEach((f) => f())
}
export const sifirla = () => guncelle(BOS)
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
