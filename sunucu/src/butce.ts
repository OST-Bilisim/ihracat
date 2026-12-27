import type { Depo } from './depo.ts'

// Dolar / milyon belirteç. Kaynak: platform.claude.com/docs/en/about-claude/pricing (27.12.2026)
const FIYAT: Record<string, { girdi: number; cikti: number; yazma: number; okuma: number }> = {
  'claude-opus-5-6': { girdi: 4, cikti: 20, yazma: 5, okuma: 0.2 },
  'claude-sonnet-5-6': { girdi: 2, cikti: 10, yazma: 2.5, okuma: 0.1 },
}
const WEB_ARAMASI = 0.01
export const MODELLER = Object.keys(FIYAT)

export interface Kullanim {
  input_tokens: number; output_tokens: number
  cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null
  server_tool_use?: { web_search_requests?: number } | null
}
export function ucret(model: string, k: Kullanim) {
  const f = FIYAT[model]
  return (k.input_tokens * f.girdi + k.output_tokens * f.cikti + (k.cache_creation_input_tokens ?? 0) * f.yazma + (k.cache_read_input_tokens ?? 0) * f.okuma) / 1e6
    + (k.server_tool_use?.web_search_requests ?? 0) * WEB_ARAMASI
}

export class ButceDoldu extends Error {}

/** Aylık üst sınır. İş başlamadan ayrılan pay, bitince gerçek tutarla değişir. */
export class Butce {
  private ayrilan = 0
  private depo: Depo
  readonly sinir: number
  constructor(depo: Depo, sinir: number) { this.depo = depo; this.sinir = sinir }

  private ay() { return new Date().toISOString().slice(0, 7) }
  harcanan() { return this.depo.oku<Record<string, number>>('kullanim.json', {})[this.ay()] ?? 0 }
  ozet() { return { harcanan: this.harcanan(), sinir: this.sinir } }

  async kullan<T>(pay: number, is: (ekle: (usd: number) => void) => Promise<T>): Promise<T> {
    if (this.harcanan() + this.ayrilan + pay > this.sinir) throw new ButceDoldu()
    this.ayrilan += pay
    try {
      return await is((usd) => {
        const hepsi = this.depo.oku<Record<string, number>>('kullanim.json', {})
        this.depo.yaz('kullanim.json', { ...hepsi, [this.ay()]: (hepsi[this.ay()] ?? 0) + usd })
      })
    } finally { this.ayrilan -= pay }
  }
}
