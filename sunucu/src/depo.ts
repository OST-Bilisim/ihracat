import { randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** Veriler tek klasörde JSON dosyalarında durur. Yazma atomiktir: yarım dosya kalmaz. */
export class Depo {
  readonly kok: string
  constructor(kok: string) { this.kok = kok; mkdirSync(kok, { recursive: true, mode: 0o700 }) }

  oku<T>(ad: string, yoksa: T): T {
    let metin: string
    try { metin = readFileSync(join(this.kok, ad), 'utf8') } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return yoksa
      throw e
    }
    return JSON.parse(metin) as T
  }
  yaz(ad: string, veri: unknown) {
    const yol = join(this.kok, ad)
    mkdirSync(dirname(yol), { recursive: true, mode: 0o700 })
    const gecici = `${yol}.${randomUUID()}` // sunucu ve komut satırı aynı anda yazabilir
    writeFileSync(gecici, JSON.stringify(veri), { mode: 0o600 })
    renameSync(gecici, yol)
  }
  sil(ad: string) { rmSync(join(this.kok, ad), { force: true }) }
  /** Klasördeki kayıtların adları, uzantısız. */
  liste(klasor: string): string[] {
    try { return readdirSync(join(this.kok, klasor)).filter((a) => a.endsWith('.json')).map((a) => a.slice(0, -5)) } catch { return [] }
  }
}
