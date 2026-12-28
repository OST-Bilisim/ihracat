import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setImmediate as soluk } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'
import type { Grup } from './bilgi.ts'
import { GRUPLAR, ILGI } from './firma.ts'

export interface RehberSegmenti { ad: string; ilgi: 'Yüksek' | 'Orta' | 'Düşük'; kayit: number; sehirler: [string, number][] }
export interface RehberYaniti { tarih: string; tur: boolean; segmentler: RehberSegmenti[] }

/** Ürünü alması beklenen faaliyet gruplarının açık firma rehberindeki kayıt sayısı ve en çok kayıt olan şehirler. Rehber pazarın tamamı değildir. */
export async function rehberSegmentleri(klasor: string, ulke: string, tur: { grup: Grup } | null): Promise<RehberYaniti> {
  const { tarih } = JSON.parse(readFileSync(join(klasor, 'surum.json'), 'utf8')) as { tarih: string }
  if (!tur) return { tarih, tur: false, segmentler: [] }
  const say = new Map(ILGI[tur.grup][0].split(' ').map((x) => [x[0], { agirlik: Number(x.slice(1)), kayit: 0, sehir: new Map<string, number>() }]))
  const satirlar = gunzipSync(readFileSync(join(klasor, `${ulke}.tsv.gz`))).toString('utf8').split('\n')
  for (let i = 0; i < satirlar.length; i++) {
    if (i % 4000 === 0) await soluk() // büyük ülkede site diğer isteklere yanıt vermeyi sürdürür
    const s = say.get(satirlar[i][0])
    if (!s) continue
    s.kayit++
    const sehir = satirlar[i].split('\t')[2]?.trim().toLocaleUpperCase('en')
    if (sehir) s.sehir.set(sehir, (s.sehir.get(sehir) ?? 0) + 1)
  }
  const yaz = (m: string) => m.toLowerCase().replace(/(^|[\s'’/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
  return {
    tarih, tur: true,
    segmentler: [...say].filter(([, s]) => s.kayit).sort((a, b) => b[1].agirlik - a[1].agirlik || b[1].kayit - a[1].kayit).map(([g, s]) => ({
      ad: GRUPLAR[g][0], ilgi: s.agirlik >= 4 ? 'Yüksek' : s.agirlik >= 2 ? 'Orta' : 'Düşük', kayit: s.kayit,
      sehirler: [...s.sehir].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([x, n]) => [yaz(x), n] as [string, number]),
    })),
  }
}
