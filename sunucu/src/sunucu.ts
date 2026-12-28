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
import { alanAdi, elendi, ucretsizAra } from './firma.ts'
import { Ayarlar } from './ayarlar.ts'
import { postaci, type Postaci } from './eposta.ts'
import { Giden } from './giden.ts'
import type { Getir } from './getir.ts'
import { Bildirim } from './hata.ts'
import { hesapYollari } from './hesap.ts'
import { govde, Hiz, json, Red, yonlendir } from './http.ts'
import { katalogOku, type KatalogSonucu } from './katalog.ts'
import { musteriYollari } from './musteri.ts'
import { Odemeler } from './odeme.ts'
import { Oturum } from './oturum.ts'
import { bant, etiketle, izin } from './olcum.ts'
import { paytrAyari, type PaytrAyar } from './paytr.ts'
import { PazarVerisi } from './pazar.ts'
import { rehberSegmentleri } from './segment.ts'
import { pdfOku, type Sayfa } from './pdf.ts'
import type { Sayfa as HtmlSayfa } from './sayfalar.ts'
import { Uyelik } from './uyelik.ts'
import { hatirlat, yonetimYollari } from './yonetim.ts'

const ULKELER: Record<string, string> = { IT: 'İtalya', AZ: 'Azerbaycan', DE: 'Almanya', PL: 'Polonya', RO: 'Romanya', AE: 'Birleşik Arap Emirlikleri', UZ: 'Özbekistan' }
const kisa = z.string().max(600)
const AramaGovdesi = z.object({
  urunId: z.string().max(60), ulkeler: z.array(z.string().refine((k) => Object.hasOwn(ULKELER, k))).min(1).max(20).transform((l) => [...new Set(l)]),
  urun: z.object({ ad: kisa, kullanim: kisa, hs: z.string().max(20), ozellikler: z.array(z.object({ ad: kisa, deger: kisa })).max(20) }),
  yeniden: z.record(z.string(), z.array(z.string().max(200)).max(100)).optional(), // önceki sürümde bulunup yeniden değerlendirilecek siteler
  bilinen: z.record(z.string(), z.array(z.string().max(200)).max(100)), // ülke başına, zaten listede olan firmalar
})
interface Is { id: string; kim: string; urunId: string; ulke: string; durum: 'sirada' | 'suruyor' | 'bitti' | 'hata'; ilerleme: Ilerleme; firmalar: Firma[]; hata?: string }

interface Okuma { kim: string; durum: 'suruyor' | 'bitti' | 'hata'; sonuc: KatalogSonucu; hata?: string }

/** Kullanıcıya gösterilecek ileti; ayrıntı yalnızca sunucu günlüğüne yazılır. */
function hataMetni(e: unknown): [number, string] {
  if (e instanceof Red) return [e.durum, e.message]
  if (e instanceof Bildirim) return [422, e.message]
  if (e instanceof ButceDoldu) return [402, 'Bu ayki kullanım sınırına ulaşıldı. Sınır sunucu ayarından yükseltilebilir.']
  console.error(e)
  if (e instanceof Anthropic.AuthenticationError) return [502, 'Claude API anahtarı geçersiz. Sunucudaki anahtarı kontrol edin.']
  if (e instanceof Anthropic.RateLimitError) return [503, 'Claude API şu an yoğun. Birkaç dakika sonra yeniden deneyin.']
  if (e instanceof Anthropic.APIError) return [502, 'Claude API yanıt vermedi. Hesaptaki bakiyeyi kontrol edin veya biraz sonra yeniden deneyin.']
  return [500, 'Beklenmeyen bir hata oluştu. Yeniden deneyin.']
}

export interface Ayar { veri: string; statik: string; claude: Claude | null; sinir: number; okuyucu: string; firmaVerisi: string; getir?: Getir; posta: Postaci; paytr: PaytrAyar | null; site: string; ekipEposta: string[]; pazar?: PazarVerisi | null; plusVar?: (kim: string) => boolean }
const surumu = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
const ES_ZAMANLI = 4 // sunucunun belleği dar; araştırma ve okuma sayısı ayrı ayrı sınırlıdır

export function uygulama({ veri, statik, claude, sinir, okuyucu, firmaVerisi, getir, posta: ilkPosta, paytr, site, ekipEposta, pazar = null, plusVar: denetim }: Ayar) {
  const depo = new Depo(veri), oturum = new Oturum(depo), butce = new Butce(depo, sinir)
  const ayarlar = new Ayarlar(depo, paytr, ilkPosta)
  const uyelik = new Uyelik(depo, oturum), odemeler = new Odemeler(depo, uyelik, () => ayarlar.paytr, site), posta = new Giden(depo, uyelik, ayarlar.posta, site)
  uyelik.yaridaKalanlar(); posta.eksikler(); void posta.calis()
  setInterval(() => void posta.calis(), 60_000).unref()
  const plusVar = denetim ?? ((hesap: string) => uyelik.plusVar(hesap))
  setInterval(() => { try { uyelik.eskileriSil(); hatirlat(uyelik, posta, site) } catch (e) { console.error(e) } }, 3600_000).unref()
  const ekibe = (konu: string, metin: string, hesap: string) => { for (const kime of ekipEposta) void posta.gonder({ kime, konu, metin, hesap, gun: 7 }) }
  const uygulamaSayfasi = readFileSync(join(statik, 'index.html'), 'utf8')
  const girisSayfasi = readFileSync(join(statik, 'giris.html'), 'utf8')
  const yonetimSayfasi = readFileSync(join(statik, 'yonetim.html'))
  const tanitimSayfasi = readFileSync(join(statik, 'tanitim.html')), onizleme = readFileSync(join(statik, 'onizleme.png'))
  const kural = (sayfa: string) => {
    const betikler = [...sayfa.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ')
    return `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; script-src ${betikler || "'none'"}; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`
  }
  const girisKurali = kural(girisSayfasi), tanitimKurali = kural(tanitimSayfasi.toString('utf8')), yonetimKurali = kural(yonetimSayfasi.toString('utf8')).replace('form-action', "connect-src 'self'; form-action")
  const tanitimMetni = tanitimSayfasi.toString('utf8'), satisAcik = tanitimMetni.replace('data-satis="kapali"', 'data-satis="acik"')
  const isler = new Map<string, Is>()
  const okumalar = new Map<string, Okuma>()
  const mesgul = new Set<string>()
  const bakilan = new Map<string, Set<string>>() // ürün ve ülke başına açılmış siteler; "daha fazla ara" devamından başlar

  const isHizi = new Hiz(30, 60)
  function goster(y: ServerResponse, p: HtmlSayfa, durum = 200) {
    const yer: Record<string, string> = { baslik: p.baslik, sinif: p.genis ? 'genis' : '', icerik: p.icerik }
    // Ödeme formu PayTR'nin sayfasıdır ve yalnızca orada çerçeve açılır.
    const o = p.donusum && ayarlar.olcum, cikti = girisSayfasi.replace(/\{\{(baslik|sinif|icerik)\}\}/g, (_, k: string) => yer[k])
    const e = o ? etiketle(cikti, girisKurali, o, p.donusum) : { sayfa: cikti, kural: girisKurali }
    y.writeHead(durum, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `${e.kural}${p.icerik.includes('<iframe') ? '; frame-src https://www.paytr.com' : ''}`, ...(p.icerik.includes('<iframe') && { 'referrer-policy': 'strict-origin-when-cross-origin' }), ...(p.yenile && { refresh: String(p.yenile) }), ...(p.yonlen && { refresh: `5;url=${p.yonlen}` }) })
      .end(e.sayfa)
  }
  const hesapYolu = hesapYollari({ uyelik, oturum, odemeler, posta, site, olcum: () => ayarlar.olcum, ekibe, goster })
  const musteriYolu = musteriYollari({ uyelik, odemeler, posta, site }), yonetimYolu = yonetimYollari({ uyelik, odemeler, ayarlar, posta, site, ekipEposta })

  function yerVar(kim: string, suren: number) {
    if (suren >= ES_ZAMANLI) throw new Red(503, 'Şu an çok sayıda işlem sürüyor. Birkaç dakika sonra yeniden deneyin.')
    if (isHizi.dolu(kim)) throw new Red(429, 'Kısa sürede çok fazla işlem başlatıldı. Bir saat sonra yeniden deneyin.')
    isHizi.say(kim)
  }
  const dosyaAdi = (istek: IncomingMessage) => { try { return decodeURIComponent(String(istek.headers['x-dosya'] ?? '')) } catch { return '' } }

  /** Claude işini bütçe içinde yürütür. */
  const butceyle = <T>(pay: number, is: (harca: (usd: number) => void) => Promise<T>) => butce.kullan(pay, async (harca) => {
    try { return await is(harca) } catch (e) {
      // Bağlantı yarıda koptuysa gerçek tutar bilinmez; temkinli bir tahmin yazılır.
      if (e instanceof Anthropic.APIError && !e.status) harca(pay / 2)
      throw e
    }
  })

  async function api(istek: IncomingMessage, y: ServerResponse, yol: string, sorgu: URLSearchParams, kisi: string) {
    // Kayıtlar kişiye değil firma hesabına bağlıdır; aynı firmanın ekip üyeleri aynı `kim` ile gelir.
    const { hesap: kim, yetki } = uyelik.kimlik(kisi)
    const is = `${istek.method} ${yol}`
    if (is === 'GET /api/durum') {
      const durum = depo.oku(`durum/${kim}.json`, null), surum = surumu(durum)
      return json(y, 200, sorgu.get('surum') === surum ? { surum } : { durum, surum, kullanim: butce.ozet() })
    }
    if (await musteriYolu(istek, y, yol, kisi)) return
    if (yetki === 'gorur' && istek.method !== 'GET') throw new Red(403, 'Bu hesapta yalnızca görüntüleme yetkiniz var.')
    if (is === 'GET /api/pazar') {
      if (!plusVar(kim)) return json(y, 402, { hata: 'Pazar analizi Plus paketinde açıktır.', kod: 'paket' })
      if (!pazar) throw new Red(503, 'Ticaret verisi bu sunucuda kurulu değil.')
      const hs = (sorgu.get('hs') ?? '').slice(0, 20), veri = pazar.urun(hs)
      return json(y, 200, { veri, yakin: veri ? [] : pazar.yakin(hs) })
    }
    if (is === 'GET /api/segment') {
      if (!plusVar(kim)) return json(y, 402, { hata: 'Alıcı segmenti analizi Plus paketinde açıktır.', kod: 'paket' })
      const s = sorgu, al = (ad: string) => (s.get(ad) ?? '').slice(0, 600), ulke = al('ulke')
      if (!Object.hasOwn(ULKELER, ulke)) throw new Red(400, 'Bu ülke için firma rehberi yok.')
      return json(y, 200, await rehberSegmentleri(firmaVerisi, ulke, aramaTuru(al('ad'), al('hs'), al('kullanim'))))
    }
    if (is === 'PUT /api/durum') {
      const v: unknown = JSON.parse((await govde(istek, 3_000_000)).toString('utf8'))
      if (typeof v !== 'object' || !v || Array.isArray(v)) throw new Red(400, 'Geçersiz veri.')
      // Ekip üyeleri aynı kaydı düzenler. Tarayıcı eski bir sürümün üstüne yazacaksa önce yenisini alıp birleştirir.
      const eski = depo.oku<unknown>(`durum/${kim}.json`, null), beklenen = istek.headers['x-surum'], surum = surumu(eski)
      if (beklenen && beklenen !== surum) return json(y, 409, { hata: 'Kayıt bu arada değişti.', durum: eski, surum })
      depo.yaz(`durum/${kim}.json`, v)
      uyelik.durumDegisti(kim, kisi, eski, v)
      return json(y, 200, { surum: surumu(v) })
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
      yerVar(kim, [...okumalar.values()].filter((o) => o.durum === 'suruyor').length)
      const o: Okuma = { kim, durum: 'suruyor', sonuc: { urunler: [], elenen: 0 } }, id = randomUUID()
      okumalar.set(id, o)
      let sayfalar: Sayfa[]
      try { sayfalar = await pdfOku(pdf) } catch { okumalar.delete(id); throw new Red(422, 'PDF açılamadı. Dosya bozuk veya şifreli olabilir.') }
      if (sayfalar.map((s) => s.metin).join('').length < 80) { okumalar.delete(id); throw new Red(422, 'Bu PDF’te seçilebilir yazı yok, büyük olasılıkla taranmış bir resim. Kataloğun yazı içeren halini yükleyin.') }
      let hak: ReturnType<Uyelik['ayir']>
      try { hak = uyelik.ayir(kim, kisi, 'katalog') } catch (e) { okumalar.delete(id); throw e }
      uyelik.olay(kim, kisi, 'katalog', dosyaAdi(istek))
      katalogOku(sayfalar, okuyucu, (s) => { o.sonuc = s })
        .then((sonuc) => {
          Object.assign(o, { durum: 'bitti', sonuc })
          const n = sonuc.urunler.filter((u) => u.ozellikler.length || u.kullanim).length
          if (n) hak.tamam(); else hak.birak()
          uyelik.olay(kim, kisi, n ? 'katalog-bitti' : 'katalog-hata', n ? `${n} ürün bulundu` : 'ürün bulunamadı')
        }, (e) => { Object.assign(o, { durum: 'hata', hata: hataMetni(e)[1] }); hak.birak(); uyelik.olay(kim, kisi, 'katalog-hata', o.hata!) })
        .catch(console.error)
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
      const { urunId, urun, ulkeler } = g.data, tarih = new Date().toISOString().slice(0, 10)
      if (mesgul.has(kim)) throw new Red(409, 'Süren bir araştırma var. Bitmesini bekleyin.')
      yerVar(kim, [...isler.values()].filter((x) => x.durum === 'suruyor').length)
      const haklar = uyelik.ayirCok(kim, kisi, 'arastirma', ulkeler.length) // her ülke bir araştırma hakkıdır
      const sira = ulkeler.map((ulke, i): Is => ({ id: randomUUID(), kim, urunId, ulke, durum: i ? 'sirada' : 'suruyor', ilerleme: { arama: 0, sayfa: 0, son: '' }, firmalar: [] }))
      for (const a of sira) isler.set(a.id, a)
      const ara = async (a: Is) => {
        const aranan = { urun, ulke: ULKELER[a.ulke], bilinen: g.data.bilinen[a.ulke] ?? [], yeniden: g.data.yeniden?.[a.ulke] ?? [] }, ilerle = (i: Ilerleme) => { a.ilerleme = i }
        if (claude) return butceyle(ARAMA_PAYI, (harca) => claude.firmaAra(aranan, tarih, harca, ilerle))
        const anahtar = [kim, urunId, a.ulke, urun.ad, urun.hs].join('|'), atla = bakilan.get(anahtar) ?? new Set<string>()
        for (const b of aranan.bilinen) { const u = /\((https?:\/\/[^)]+)\)$/.exec(b)?.[1]; if (u && URL.canParse(u)) atla.add(alanAdi(u)) }
        for (const u of aranan.yeniden) if (URL.canParse(u)) atla.delete(alanAdi(u))
        const firmalar = await ucretsizAra(firmaVerisi, aranan, { ulkeKodu: a.ulke, atla }, tarih, ilerle, getir)
        bakilan.set(anahtar, atla)
        return firmalar
      }
      // Sunucu küçük olduğu için ülkeler sırayla araştırılır; birindeki hata diğerlerini durdurmaz.
      const yurut = async () => {
        for (const [i, a] of sira.entries()) {
          const ne = `${urun.ad}, ${ULKELER[a.ulke]}`
          a.durum = 'suruyor'
          let son: Pick<Is, 'durum' | 'firmalar' | 'hata'>
          try {
            uyelik.olay(kim, kisi, 'arastirma', ne)
            son = { durum: 'bitti', firmalar: await ara(a) }
          } catch (e) { son = { durum: 'hata', firmalar: [], hata: hataMetni(e)[1] } }
          Object.assign(a, son)
          try {
            const bulunan = son.firmalar.filter((f) => !elendi(f)).length
            // Hak yalnızca uygun firma bulunan araştırmada kullanılmış sayılır.
            if (bulunan) haklar[i].tamam(); else haklar[i].birak()
            depo.yaz(`arama/${a.id}.json`, a); isler.delete(a.id)
            uyelik.olay(kim, kisi, son.hata ? 'arastirma-hata' : 'arastirma-bitti', `${ne}: ${son.hata ?? `${bulunan} firma`}`)
          } catch (e) { console.error(e) }
        }
      }
      mesgul.add(kim)
      void yurut().finally(() => mesgul.delete(kim))
      return json(y, 202, { isler: sira.map(({ id, ulke }) => ({ id, ulke })) })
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
      const [yol, ek = ''] = (istek.url ?? '/').split('?'), sorgu = new URLSearchParams(ek)
      if (yol === '/saglik') return y.writeHead(200).end('tamam')
      if (istek.method !== 'GET' && istek.method !== 'HEAD' && yol !== '/paytr/bildirim') { // PayTR bildirimi kendi imzasıyla denetlenir
        // Diğer alt alan adları aynı "site" sayılır; bu yüzden kaynak birebir denetlenir.
        const kaynak = istek.headers['sec-fetch-site'] ?? (istek.headers.origin && URL.parse(istek.headers.origin)?.host === istek.headers.host ? 'same-origin' : 'yok')
        if (kaynak !== 'same-origin') throw new Red(403, 'İstek reddedildi.')
      }
      const kim = oturum.kim(istek.headers.cookie)
      if (yol === '/cikis' && istek.method === 'POST') return yonlendir(y, '/giris', Oturum.cikis)
      if (await hesapYolu(istek, y, yol, sorgu, kim)) return
      if (yol === '/onizleme.png') return y.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' }).end(onizleme)
      if (yol === '/tanitim' || (yol === '/' && !kim)) {
        if (yol === '/') y.removeHeader('x-robots-tag') // tanıtım sayfası arama motorlarına açıktır, portal kapalıdır
        let sayfa = odemeler.canli ? satisAcik : tanitimMetni, kurali = tanitimKurali
        if (ayarlar.olcum) {
          const secim = izin(istek.headers.cookie)
          sayfa = bant(sayfa, secim, istek.url ?? '/') // reklamdan gelen adres (gclid) izinden sonra da korunur
          if (secim === 'kabul') ({ sayfa, kural: kurali } = etiketle(sayfa, tanitimKurali, ayarlar.olcum))
        }
        return y.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': kurali }).end(sayfa)
      }
      if (!kim) return yol.startsWith('/api/') ? json(y, 401, { hata: 'Oturumunuz kapandı. Yeniden giriş yapın.' }) : yonlendir(y, '/giris')
      if (yol === '/api/yonetim' || yol.startsWith('/api/yonetim/')) return await yonetimYolu(istek, y, yol, kim)
      if (yol.startsWith('/api/')) return await api(istek, y, yol, sorgu, kim)
      if (yol === '/yonetim' && uyelik.rol(kim)) return y.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': yonetimKurali }).end(yonetimSayfasi)
      if (yol !== '/') return yonlendir(y, '/')
      const k = uyelik.kimlik(kim)
      y.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "frame-ancestors 'none'; base-uri 'none'; form-action 'self'" })
        .end(uygulamaSayfasi.replace('<html lang="tr"', `<html lang="tr" data-kullanici="${kim}" data-arama="${claude ? 'ucretli' : 'var'}" data-plus="${plusVar(k.hesap) ? 'var' : 'yok'}" data-uye="${k.uye ? 'var' : 'yok'}"${uyelik.bekleyen(k.hesap) ? ' data-odeme="bekliyor"' : ''}${k.uye && !k.uye.dogrulandi && posta.acik ? ` data-dogrula="${k.uye.eposta}"` : ''} data-yetki="${k.yetki}"${k.rol ? ' data-ekip="var"' : ''}`))
    } catch (e) {
      const [durum, hata] = e instanceof SyntaxError ? [400, 'Geçersiz istek.'] as const : hataMetni(e)
      if (!y.headersSent) json(y, durum, { hata, ...(e instanceof Red && e.kod && { kod: e.kod }) }); else y.end()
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
  if (komut === 'yonetici' && ad) {
    const depo = new Depo(veri), sifre = await new Uyelik(depo, new Oturum(depo)).calisanEkle(ad, ad, 'yonetici')
    return console.log(`Yönetim paneli: ${process.env.SITE ?? 'https://ihracatofisim.com'}/yonetim\nKullanıcı adı: ${ad}\nŞifre: ${sifre}\nBu şifre bir daha gösterilmez.`)
  }
  if (komut === 'eposta-dene' && ad) {
    const p = new Ayarlar(new Depo(veri), null, postaci(process.env)).posta
    if (!p.acik) return console.log('E-posta sunucusu tanımlı değil. Yönetim panelinde Ayarlar sayfasından girin.')
    return console.log(await p.gonder({ kime: ad, konu: 'İhracat Ofisim deneme e-postası', metin: 'E-posta gönderimi çalışıyor.' }) ? 'Gönderildi. Gelen kutusuna ve istenmeyen klasörüne bakın.' : 'Gönderilemedi, neden yukarıda yazıyor.')
  }
  if (komut) throw new Error('Komutlar: kullanici <ad>, kullanici-sil <ad>, yonetici <ad>, eposta-dene <adres>')

  const model = process.env.MODEL || 'claude-opus-5-6', sinir = Number(process.env.AYLIK_SINIR_USD || 20)
  if (!MODELLER.includes(model)) throw new Error(`MODEL şunlardan biri olmalı: ${MODELLER.join(', ')}`)
  if (!(sinir >= 0)) throw new Error('AYLIK_SINIR_USD bir sayı olmalı.')
  const claude = process.env.ANTHROPIC_API_KEY ? new Claude(new Anthropic(), model) : null
  const port = Number(process.env.PORT || 8080)
  const statik = process.env.STATIK ?? import.meta.dirname
  let pazar: PazarVerisi | null = null
  try { pazar = new PazarVerisi(statik) } catch (e) { console.error('Ticaret verisi açılamadı, pazar analizi kapalı:', (e as Error).message) }
  uygulama({ veri, statik, pazar, claude, sinir, okuyucu: process.env.OKUYUCU_ADRES ?? 'http://ihracatcim-okuyucu:8081', posta: postaci(process.env), paytr: paytrAyari(process.env), site: process.env.SITE ?? 'https://ihracatofisim.com', ekipEposta: (process.env.EKIP_EPOSTA || 'info@ostbilisim.com').split(',').map((e) => e.trim()).filter(Boolean),
    firmaVerisi: process.env.FIRMA_VERISI ?? join(import.meta.dirname, 'firma-verisi') }).listen(port, () => console.log(`İhracat Ofisim ${port} portunda. Firma araştırması: ${claude ? `Claude (${model}, ayda en çok ${sinir} $)` : 'açık firma rehberi ve firma siteleri (ücretsiz)'}.`))
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await ana()
