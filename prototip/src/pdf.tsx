import type { ReactNode } from 'react'
import esanjor from '../ornek/plakali-esanjor-foyu.pdf?inline'
import fan from '../ornek/santrifuj-fan-katalogu.pdf?inline'
import filtre from '../ornek/hava-filtreleri-2026.pdf?inline'
import type { UrunId } from './veri'

// Örnek kataloglar sayfanın içindedir. Kullanıcının dosyası yalnızca bu sekmede, sayfa kapanana kadar tutulur.
const adresler = new Map<UrunId, string>()
export const pdfEkle = (urun: UrunId, dosya: Blob) => { adresler.set(urun, URL.createObjectURL(dosya)) }
const coz = (veri: string) => new Blob([Uint8Array.from(atob(veri.slice(veri.indexOf(',') + 1)), (c) => c.charCodeAt(0))], { type: 'application/pdf' })
Object.entries({ fan, esanjor, filtre }).forEach(([urun, veri]) => pdfEkle(urun, coz(veri)))

export const pdfVar = (urun: UrunId) => adresler.has(urun)
/** Kataloğun PDF'ini istenen sayfada yeni sekmede açar; dosya artık elde değilse yazı olarak kalır. */
export const PdfBaglanti = ({ urun, sayfa, children }: { urun: UrunId; sayfa?: number; children: ReactNode }) =>
  pdfVar(urun) ? <a href={`${adresler.get(urun)}${sayfa ? `#page=${sayfa}` : ''}`} target="_blank" rel="noreferrer">{children}</a> : <>{children}</>
