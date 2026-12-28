import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

/** Bir pazar: yıllık toplam ithalat, yıllık Türkiye'den ithalat (bin $), ortalama ve Türk malının birim fiyatı ($/kg), en büyük tedarikçiler [ülke, son yıl, ilk yıl, birim fiyat]. null: kayıt yok. */
export type UlkeKaydi = [(number | null)[], number[], number | null, number | null, [string, number, number, number | null][]]
export interface UrunKaydi { d: number[]; t: number[]; u: Record<string, UlkeKaydi> } // d: dünya ithalatı, t: Türkiye'nin toplam ihracatı
export interface PazarYaniti extends UrunKaydi { hs: string; surum: string; revizyon: string; yillar: number[] }

interface Dizin { surum: string; revizyon: string; yillar: number[]; urunler: Record<string, [number, number, number]> }

/** `pazar/hazirla.py` çıktısını okur. Bellekte yalnızca dizin durur; ürün kaydı istenince diskten okunur. */
export class PazarVerisi {
  readonly #dizin: Dizin
  readonly #dosya: string
  constructor(klasor: string) {
    this.#dizin = JSON.parse(readFileSync(join(klasor, 'pazar.json'), 'utf8')) as Dizin
    this.#dosya = join(klasor, 'pazar.dat')
  }
  urun(hs: string): PazarYaniti | null {
    const kod = hs.replace(/\D/g, '').slice(0, 6)
    if (kod.length < 6 || !Object.hasOwn(this.#dizin.urunler, kod)) return null
    const [konum, boy] = this.#dizin.urunler[kod], b = Buffer.alloc(boy), d = openSync(this.#dosya, 'r')
    try { readSync(d, b, 0, boy, konum) } finally { closeSync(d) }
    const { surum, revizyon, yillar } = this.#dizin
    return { hs: kod, surum, revizyon, yillar, ...(JSON.parse(gunzipSync(b).toString('utf8')) as UrunKaydi) }
  }
  /** Kod 6 haneden kısaysa ya da istatistikte yoksa, aynı başlıktaki kodlar; dünya ticareti (bin $) büyük olan önce. */
  yakin(hs: string): { hs: string; dunya: number }[] {
    const baslik = hs.replace(/\D/g, '').slice(0, 4)
    if (baslik.length < 4) return []
    return Object.entries(this.#dizin.urunler).filter(([k]) => k.startsWith(baslik)).map(([k, v]) => ({ hs: k, dunya: v[2] })).sort((a, b) => b.dunya - a.dunya)
  }
}
