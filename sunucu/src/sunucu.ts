import Anthropic from '@anthropic-ai/sdk'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { aramaTuru } from './bilgi.ts'
import { Butce, ButceDoldu, MODELLER } from './butce.ts'
import { ARAMA_PAYI, Claude, type Ilerleme } from './claude.ts'
import { Depo } from './depo.ts'
import type { Firma } from './dogrula.ts'
import { alanAdi, ucretsizAra } from './firma.ts'
import type { Getir } from './getir.ts'
import { Bildirim } from './hata.ts'
import { katalogOku, type KatalogSonucu } from './katalog.ts'
import { Oturum } from './oturum.ts'
import { PazarVerisi } from './pazar.ts'
import { rehberSegmentleri } from './segment.ts'
import { pdfOku, type Sayfa } from './pdf.ts'

const ULKELER: Record<string, string> = { IT: 'İtalya', AZ: 'Azerbaycan', DE: 'Almanya', PL: 'Polonya', RO: 'Romanya', AE: 'Birleşik Arap Emirlikleri', UZ: 'Özbekistan' }
const kisa = z.string().max(600)
const AramaGovdesi = z.object({
  urunId: z.string().max(60), ulke: z.string().refine((k) => Object.hasOwn(ULKELER, k)),
  urun: z.object({ ad: kisa, kullanim: kisa, hs: z.string().max(20), ozellikler: z.array(z.object({ ad: kisa, deger: kisa })).max(20) }),
  bilinen: z.array(z.string().max(200)).max(100),
})
interface Is { id: string; kim: string; urunId: string; ulke: string; durum: 'suruyor' | 'bitti' | 'hata'; ilerleme: Ilerleme; firmalar: Firma[]; hata?: string }

interface Okuma { kim: string; durum: 'suruyor' | 'bitti' | 'hata'; sonuc: KatalogSonucu; hata?: string }

class Red extends Error { kod: number; constructor(kod: number, mesaj: string) { super(mesaj); this.kod = kod } }

function govde(istek: IncomingMessage, sinir: number): Promise<Buffer> {
  return new Promise((coz, red) => {
    const parca: Buffer[] = []; let boy = 0
    istek.on('data', (p: Buffer) => { boy += p.length; if (boy <= sinir) parca.push(p) }) // fazlası okunur ama tutulmaz
    istek.on('end', () => (boy > sinir ? red(new Red(413, 'Dosya çok büyük.')) : coz(Buffer.concat(parca))))
    istek.on('error', red)
  })
}
const kacis = (m: string) => m.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Kullanıcıya gösterilecek ileti; ayrıntı yalnızca sunucu günlüğüne yazılır. */
function hataMetni(e: unknown): [number, string] {
  if (e instanceof Red) return [e.kod, e.message]
  if (e instanceof Bildirim) return [422, e.message]
  if (e instanceof ButceDoldu) return [402, 'Bu ayki kullanım sınırına ulaşıldı. Sınır sunucu ayarından yükseltilebilir.']
  console.error(e)
  if (e instanceof Anthropic.AuthenticationError) return [502, 'Claude API anahtarı geçersiz. Sunucudaki anahtarı kontrol edin.']
  if (e instanceof Anthropic.RateLimitError) return [503, 'Claude API şu an yoğun. Birkaç dakika sonra yeniden deneyin.']
  if (e instanceof Anthropic.APIError) return [502, 'Claude API yanıt vermedi. Hesaptaki bakiyeyi kontrol edin veya biraz sonra yeniden deneyin.']
  return [500, 'Beklenmeyen bir hata oluştu. Yeniden deneyin.']
}

export interface Ayar { veri: string; statik: string; claude: Claude | null; sinir: number; okuyucu: string; firmaVerisi: string; getir?: Getir; pazar?: PazarVerisi | null; plusVar?: (kim: string) => boolean }

export function uygulama({ veri, statik, claude, sinir, okuyucu, firmaVerisi, getir, pazar = null, plusVar = () => true }: Ayar) {
  const depo = new Depo(veri), oturum = new Oturum(depo), butce = new Butce(depo, sinir)
  const uygulamaSayfasi = readFileSync(join(statik, 'index.html'), 'utf8')
  const girisSayfasi = readFileSync(join(statik, 'giris.html'), 'utf8')
  const tanitimSayfasi = readFileSync(join(statik, 'tanitim.html')), onizleme = readFileSync(join(statik, 'onizleme.png'))
  const kural = (sayfa: string) => {
    const betikler = [...sayfa.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ')
    return `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; script-src ${betikler || "'none'"}; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`
  }
  const girisKurali = kural(girisSayfasi), tanitimKurali = kural(tanitimSayfasi.toString('utf8'))
  const isler = new Map<string, Is>()
  const okumalar = new Map<string, Okuma>()
  const mesgul = new Set<string>()
  const bakilan = new Map<string, Set<string>>() // ürün ve ülke başına açılmış siteler; "daha fazla ara" devamından başlar

  const json = (y: ServerResponse, kod: number, v: unknown) => y.writeHead(kod, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(v))
  const yonlendir = (y: ServerResponse, yer: string, cerez?: string) => y.writeHead(303, { location: yer, ...(cerez && { 'set-cookie': cerez }) }).end()
  const giris = (y: ServerResponse, kod = 200, hata = '', ad = '') => y.writeHead(kod, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': girisKurali })
    .end(girisSayfasi.replace('{{hata}}', () => kacis(hata)).replace('{{kullanici}}', () => kacis(ad)))

  /** Claude işini bütçe içinde ve kullanıcı başına tek tek yürütür. */
  async function calistir<T>(kim: string, pay: number, is: (harca: (usd: number) => void) => Promise<T>) {
    if (mesgul.has(kim)) throw new Red(409, 'Süren bir işlem var. Bitmesini bekleyin.')
    mesgul.add(kim)
    try {
      return await butce.kullan(pay, async (harca) => {
        try { return await is(harca) } catch (e) {
          // Bağlantı yarıda koptuysa gerçek tutar bilinmez; temkinli bir tahmin yazılır.
          if (e instanceof Anthropic.APIError && !e.status) harca(pay / 2)
          throw e
        }
      })
    } finally { mesgul.delete(kim) }
  }

  async function girisYap(istek: IncomingMessage, y: ServerResponse) {
    const form = new URLSearchParams((await govde(istek, 4096)).toString('utf8'))
    const ad = (form.get('kullanici') ?? '').trim().toLowerCase(), sifre = (form.get('sifre') ?? '').trim() // kopyalarken gelen boşluk
    // Deneme kilidi yoktur (kullanıcı kararı). Güvenlik, sifreVer'in ürettiği 16 karakterlik rastgele şifreye dayanır.
    if (!(await oturum.sifreDogru(ad, sifre))) return giris(y, 401, 'Kullanıcı adı veya şifre yanlış.', ad)
    yonlendir(y, '/', oturum.cerez(ad))
  }

  async function api(istek: IncomingMessage, y: ServerResponse, yol: string, kim: string) {
    const is = `${istek.method} ${yol}`
    if (is === 'GET /api/pazar') {
      if (!plusVar(kim)) return json(y, 402, { hata: 'Pazar analizi Plus paketinde açıktır.', kod: 'paket' })
      if (!pazar) throw new Red(503, 'Ticaret verisi bu sunucuda kurulu değil.')
      const hs = (new URLSearchParams(istek.url!.split('?')[1]).get('hs') ?? '').slice(0, 20), veri = pazar.urun(hs)
      return json(y, 200, { veri, yakin: veri ? [] : pazar.yakin(hs) })
    }
    if (is === 'GET /api/segment') {
      if (!plusVar(kim)) return json(y, 402, { hata: 'Alıcı segmenti analizi Plus paketinde açıktır.', kod: 'paket' })
      const s = new URLSearchParams(istek.url!.split('?')[1]), al = (ad: string) => (s.get(ad) ?? '').slice(0, 600), ulke = al('ulke')
      if (!Object.hasOwn(ULKELER, ulke)) throw new Red(400, 'Bu ülke için firma rehberi yok.')
      return json(y, 200, await rehberSegmentleri(firmaVerisi, ulke, aramaTuru(al('ad'), al('hs'), al('kullanim'))))
    }
    if (is === 'GET /api/durum') return json(y, 200, { durum: depo.oku(`durum/${kim}.json`, null), kullanim: butce.ozet() })
    if (is === 'PUT /api/durum') {
      const v: unknown = JSON.parse((await govde(istek, 3_000_000)).toString('utf8'))
      if (typeof v !== 'object' || !v || Array.isArray(v)) throw new Red(400, 'Geçersiz veri.')
      depo.yaz(`durum/${kim}.json`, v)
      return json(y, 200, {})
    }
    if (is.startsWith('GET /api/arama/')) {
      const id = yol.slice('/api/arama/'.length)
      if (!/^[0-9a-f-]{36}$/.test(id)) throw new Red(404, 'Araştırma bulunamadı.')
      const a = isler.get(id) ?? depo.oku<Is | null>(`arama/${id}.json`, null)
      if (!a || a.kim !== kim) throw new Red(404, 'Araştırma yarıda kaldı. Yeniden başlatın.')
      return json(y, 200, { ...a, kullanim: butce.ozet() })
    }
    if (is === 'POST /api/katalog') {
      const pdf = await govde(istek, 20_000_000)
      if (pdf.subarray(0, 1024).indexOf('%PDF-') < 0) throw new Red(415, 'Bu dosya PDF değil.')
      if ([...okumalar.values()].some((o) => o.kim === kim && o.durum === 'suruyor')) throw new Red(409, 'Süren bir okuma var. Bitmesini bekleyin.')
      const o: Okuma = { kim, durum: 'suruyor', sonuc: { urunler: [], elenen: 0 } }, id = randomUUID()
      okumalar.set(id, o)
      let sayfalar: Sayfa[]
      try { sayfalar = await pdfOku(pdf) } catch { okumalar.delete(id); throw new Red(422, 'PDF açılamadı. Dosya bozuk veya şifreli olabilir.') }
      if (sayfalar.map((s) => s.metin).join('').length < 80) { okumalar.delete(id); throw new Red(422, 'Bu PDF’te seçilebilir yazı yok, büyük olasılıkla taranmış bir resim. Kataloğun yazı içeren halini yükleyin.') }
      katalogOku(sayfalar, okuyucu, (s) => { o.sonuc = s })
        .then((sonuc) => Object.assign(o, { durum: 'bitti', sonuc }), (e) => Object.assign(o, { durum: 'hata', hata: hataMetni(e)[1] }))
        .finally(() => setTimeout(() => okumalar.delete(id), 24 * 3600_000).unref())
      return json(y, 202, { id, sayfa: sayfalar.length })
    }
    if (is.startsWith('GET /api/katalog/')) {
      const o = okumalar.get(yol.slice('/api/katalog/'.length))
      if (!o || o.kim !== kim) throw new Red(404, 'Katalog okuması yarıda kaldı. Dosyayı yeniden yükleyin.')
      return json(y, 200, o)
    }
    if (is === 'POST /api/arama') {
      const g = AramaGovdesi.safeParse(JSON.parse((await govde(istek, 100_000)).toString('utf8')))
      if (!g.success) throw new Red(400, 'Ürün bilgileri geçersiz.')
      const a: Is = { id: randomUUID(), kim, urunId: g.data.urunId, ulke: g.data.ulke, durum: 'suruyor', ilerleme: { arama: 0, sayfa: 0, son: '' }, firmalar: [] }
      const aranan = { ...g.data, ulke: ULKELER[g.data.ulke] }, tarih = new Date().toISOString().slice(0, 10), ilerle = (i: Ilerleme) => { a.ilerleme = i }
      const ucretsiz = async () => {
        const anahtar = [kim, a.urunId, a.ulke, aranan.urun.ad, aranan.urun.hs].join('|'), atla = bakilan.get(anahtar) ?? new Set<string>()
        for (const b of aranan.bilinen) { const u = /\((https?:\/\/[^)]+)\)$/.exec(b)?.[1]; if (u && URL.canParse(u)) atla.add(alanAdi(u)) }
        const firmalar = await ucretsizAra(firmaVerisi, aranan, { ulkeKodu: a.ulke, atla }, tarih, ilerle, getir)
        bakilan.set(anahtar, atla)
        return firmalar
      }
      if (mesgul.has(kim)) throw new Red(409, 'Süren bir işlem var. Bitmesini bekleyin.')
      const sonuc = claude ? calistir(kim, ARAMA_PAYI, (harca) => claude.firmaAra(aranan, tarih, harca, ilerle)) : (mesgul.add(kim), ucretsiz().finally(() => mesgul.delete(kim)))
      isler.set(a.id, a)
      const bitir = (degisim: Partial<Is>) => { Object.assign(a, degisim); depo.yaz(`arama/${a.id}.json`, a); isler.delete(a.id) }
      sonuc.then((firmalar) => bitir({ durum: 'bitti', firmalar }), (e) => bitir({ durum: 'hata', hata: hataMetni(e)[1] })).catch(console.error)
      return json(y, 202, { id: a.id })
    }
    throw new Red(404, 'Bulunamadı.')
  }

  return createServer(async (istek, y) => {
    y.setHeader('strict-transport-security', 'max-age=31536000')
    y.setHeader('x-content-type-options', 'nosniff')
    y.setHeader('x-robots-tag', 'noindex, nofollow')
    y.setHeader('referrer-policy', 'same-origin')
    y.setHeader('cache-control', 'no-store')
    try {
      const yol = (istek.url ?? '/').split('?')[0]
      if (yol === '/saglik') return y.writeHead(200).end('tamam')
      if (istek.method !== 'GET' && istek.method !== 'HEAD') {
        // Diğer alt alan adları aynı "site" sayılır; bu yüzden kaynak birebir denetlenir.
        const kaynak = istek.headers['sec-fetch-site'] ?? (istek.headers.origin && URL.parse(istek.headers.origin)?.host === istek.headers.host ? 'same-origin' : 'yok')
        if (kaynak !== 'same-origin') throw new Red(403, 'İstek reddedildi.')
      }
      const kim = oturum.kim(istek.headers.cookie)
      if (yol === '/giris' && istek.method === 'POST') return await girisYap(istek, y)
      if (yol === '/cikis' && istek.method === 'POST') return yonlendir(y, '/giris', Oturum.cikis)
      if (yol === '/giris') return kim ? yonlendir(y, '/') : giris(y)
      if (yol === '/onizleme.png') return y.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' }).end(onizleme)
      if (yol === '/tanitim' || (yol === '/' && !kim)) {
        if (yol === '/') y.removeHeader('x-robots-tag') // tanıtım sayfası arama motorlarına açıktır, portal kapalıdır
        return y.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': tanitimKurali }).end(tanitimSayfasi)
      }
      if (!kim) return yol.startsWith('/api/') ? json(y, 401, { hata: 'Oturumunuz kapandı. Yeniden giriş yapın.' }) : yonlendir(y, '/giris')
      if (yol.startsWith('/api/')) return await api(istek, y, yol, kim)
      if (yol !== '/') return yonlendir(y, '/')
      y.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "frame-ancestors 'none'; base-uri 'none'; form-action 'self'" })
        .end(uygulamaSayfasi.replace('<html lang="tr"', `<html lang="tr" data-kullanici="${kim}" data-arama="${claude ? 'ucretli' : 'var'}" data-plus="${plusVar(kim) ? 'var' : 'yok'}"`))
    } catch (e) {
      const [kod, hata] = e instanceof SyntaxError ? [400, 'Geçersiz istek.'] as const : hataMetni(e)
      if (!y.headersSent) json(y, kod, { hata }); else y.end()
    }
  })
}

async function ana() {
  const [komut, ad] = process.argv.slice(2)
  const veri = process.env.VERI ?? '/veri'
  if (komut === 'kullanici' && ad) {
    const sifre = await new Oturum(new Depo(veri)).sifreVer(ad)
    return console.log(`Kullanıcı adı: ${ad}\nŞifre: ${sifre}\nBu şifre bir daha gösterilmez.`)
  }
  if (komut === 'kullanici-sil' && ad) return console.log(new Oturum(new Depo(veri)).sil(ad) ? 'Silindi.' : 'Böyle bir kullanıcı yok.')
  if (komut) throw new Error('Komutlar: kullanici <ad>, kullanici-sil <ad>')

  const model = process.env.MODEL || 'claude-opus-5-6', sinir = Number(process.env.AYLIK_SINIR_USD || 20)
  if (!MODELLER.includes(model)) throw new Error(`MODEL şunlardan biri olmalı: ${MODELLER.join(', ')}`)
  if (!(sinir >= 0)) throw new Error('AYLIK_SINIR_USD bir sayı olmalı.')
  const claude = process.env.ANTHROPIC_API_KEY ? new Claude(new Anthropic(), model) : null
  const port = Number(process.env.PORT || 8080)
  const statik = process.env.STATIK ?? import.meta.dirname
  let pazar: PazarVerisi | null = null
  try { pazar = new PazarVerisi(statik) } catch (e) { console.error('Ticaret verisi açılamadı, pazar analizi kapalı:', (e as Error).message) }
  uygulama({ veri, statik, claude, sinir, pazar, okuyucu: process.env.OKUYUCU_ADRES ?? 'http://ihracatcim-okuyucu:8081', firmaVerisi: process.env.FIRMA_VERISI ?? join(import.meta.dirname, 'firma-verisi') }).listen(port, () => console.log(`İhracat Ofisim ${port} portunda. Firma araştırması: ${claude ? `Claude (${model}, ayda en çok ${sinir} $)` : 'açık firma rehberi ve firma siteleri (ücretsiz)'}.`))
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await ana()
