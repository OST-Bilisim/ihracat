import type { Durum } from './durum'

const ANAHTAR: { [K in keyof Durum]?: (x: never) => string } = {
  urunler: (x: { id: string }) => x.id, okunan: (x: { id: string }) => x.id, firmalar: (x: { id: string }) => x.id,
  isler: (x: { id: string }) => x.id, arananlar: (x: string) => x,
  takip: (x: { firma: string; urun: string }) => `${x.firma} ${x.urun}`, elenen: (x: { firma: string; urun: string }) => `${x.firma} ${x.urun}`,
}
const ayni = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Aynı kaydı iki kişi değiştirince birleştirir: bu tarayıcıda değişen satırlar korunur, gerisi sunucudan gelir. */
export function uclu(temel: Durum, benim: Durum, onlarin: Durum): Durum {
  const sonuc = { ...onlarin } as Record<string, unknown>
  for (const k of Object.keys(benim) as (keyof Durum)[]) {
    if (ayni(temel[k], benim[k])) continue
    const kim = ANAHTAR[k] as ((x: unknown) => string) | undefined
    if (!kim) { sonuc[k] = benim[k]; continue }
    const harita = (l: unknown) => new Map(((l ?? []) as unknown[]).map((x) => [kim(x), x]))
    const t = harita(temel[k]), b = harita(benim[k]), o = harita(onlarin[k])
    for (const [id, x] of b) if (!ayni(t.get(id), x)) o.set(id, x)
    for (const id of t.keys()) if (!b.has(id)) o.delete(id)
    sonuc[k] = [...o.values()]
  }
  return sonuc as unknown as Durum
}
