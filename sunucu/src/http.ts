import type { IncomingMessage, ServerResponse } from 'node:http'

/** Kullanıcıya gösterilecek ret. `kod` arayüzün tanıdığı kısa addır ("sinir", "paket"). */
export class Red extends Error {
  durum: number; kod?: string
  constructor(durum: number, mesaj: string, kod?: string) { super(mesaj); this.durum = durum; this.kod = kod }
}
export function govde(istek: IncomingMessage, sinir: number): Promise<Buffer> {
  return new Promise((coz, red) => {
    const parca: Buffer[] = []; let boy = 0
    istek.on('data', (p: Buffer) => { boy += p.length; if (boy <= sinir) parca.push(p) }) // fazlası okunur ama tutulmaz
    istek.on('end', () => (boy > sinir ? red(new Red(413, 'Dosya çok büyük.')) : coz(Buffer.concat(parca))))
    istek.on('error', red)
  })
}
export const form = async (istek: IncomingMessage, sinir = 8192) => new URLSearchParams((await govde(istek, sinir)).toString('utf8'))
export async function jsonGovde(istek: IncomingMessage, sinir = 50_000): Promise<Record<string, unknown>> {
  const v: unknown = JSON.parse((await govde(istek, sinir)).toString('utf8'))
  if (typeof v !== 'object' || !v || Array.isArray(v)) throw new Red(400, 'Geçersiz veri.')
  return v as Record<string, unknown>
}
export const json = (y: ServerResponse, durum: number, v: unknown) => y.writeHead(durum, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(v))
export const yonlendir = (y: ServerResponse, yer: string, cerez?: string) => y.writeHead(303, { location: yer, ...(cerez && { 'set-cookie': cerez }) }).end()
export const kacis = (m: string) => m.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Caddy, bağlanan adresi listenin sonuna yazar; baştakiler istemciden gelmiş olabilir. */
export const ip = (istek: IncomingMessage) => (String(istek.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() || istek.socket.remoteAddress || '').replace(/^::ffff:/, '')

/** Belirli sürede en çok `kac` kez. Bellekte durur, yeniden başlatınca sıfırlanır. */
export class Hiz {
  private kayit = new Map<string, number[]>()
  private kac: number; private sure: number
  constructor(kac: number, dakika: number) { this.kac = kac; this.sure = dakika * 60_000 }
  dolu(anahtar: string, simdi = Date.now()) { return (this.kayit.get(anahtar) ?? []).filter((t) => t > simdi - this.sure).length >= this.kac }
  say(anahtar: string, simdi = Date.now()) {
    if (this.kayit.size > 5000) for (const [k, t] of this.kayit) if (t.at(-1)! < simdi - this.sure) this.kayit.delete(k)
    this.kayit.set(anahtar, [...(this.kayit.get(anahtar) ?? []).filter((t) => t > simdi - this.sure), simdi])
  }
}
