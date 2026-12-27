import Anthropic from '@anthropic-ai/sdk'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { Butce, ButceDoldu, ucret } from './butce.ts'
import { Claude } from './claude.ts'
import { Depo } from './depo.ts'
import { anahtar, dogrula, kisisel, type HamFirma } from './dogrula.ts'
import { araligaTamamla, birimEkle, coz, sayfaBul, sayfaSec } from './katalog.ts'
import { Oturum } from './oturum.ts'
import { uygulama } from './sunucu.ts'
import { pdfMetni } from './pdf.ts'
import { taklitClaude, taklitOkuyucu } from './taklit.ts'

const klasor = () => mkdtempSync(join(tmpdir(), 'ihr-'))
const ham = (d: Partial<HamFirma> = {}): HamFirma => ({
  ad: 'Acme', sehir: null, tur: 'Distribütör', site: 'https://www.acme.it/', ozet: '', urunPuani: 100, urunNedeni: '', rolPuani: 100, teknik: [], sinyal: null, olcek: null,
  eposta: 'info@acme.it', telefon: '+39 051 123 4567', iletisimSayfasi: 'https://acme.it/contatti', kanit: [{ iddia: 'x', url: 'https://acme.it/contatti/', tur: 'Firma sitesi' }], ...d,
})
const gorulen = { adresler: new Set(['acme.it', 'acme.it/contatti']), sayfalar: new Map([['acme.it/contatti', 'Tel. 051 1234567 Email: Info@Acme.it mario.rossi@acme.it']]) }

test('sayfada görülen iletişim bilgisi kalır, görülmeyen silinir', () => {
  const [f] = dogrula([ham()], gorulen, '2026-12-27')
  assert.equal(f.eposta, 'info@acme.it'); assert.equal(f.telefon, '+39 051 123 4567'); assert.equal(f.guven, 'Orta')
  const [g] = dogrula([ham({ eposta: 'sales@acme.it', telefon: '+39 051 999 9999', iletisimSayfasi: 'https://acme.it/yok' })], gorulen, '2026-12-27')
  assert.deepEqual([g.eposta, g.telefon, g.iletisimSayfasi], [null, null, null])
})
test('kişisel adres, açılmayan kaynak ve uydurma site elenir', () => {
  assert.equal(dogrula([ham({ eposta: 'mario.rossi@acme.it' })], gorulen, '')[0].eposta, null)
  assert.equal(dogrula([ham({ kanit: [{ iddia: 'x', url: 'https://baska.it/', tur: 'Firma sitesi' }] })], gorulen, '').length, 0)
  assert.equal(dogrula([ham({ site: 'https://uydurma.it' })], gorulen, '').length, 0)
  assert.equal(dogrula([ham({ site: 'javascript:alert(1)' })], gorulen, '').length, 0)
  assert.equal(kisisel('export.office@acme.it'), false)
  assert.equal(anahtar('http://WWW.acme.it/a/#b'), 'acme.it/a')
})
test('ücret ve aylık sınır', async () => {
  assert.equal(ucret('claude-opus-5-6', { input_tokens: 1e6, output_tokens: 1e5, server_tool_use: { web_search_requests: 5 } }).toFixed(2), '6.05')
  const b = new Butce(new Depo(klasor()), 5)
  await b.kullan(3, async (harca) => harca(2.5))
  assert.equal(b.harcanan(), 2.5)
  await assert.rejects(b.kullan(3, async () => {}), ButceDoldu)
})
test('şifre yenilenince ve kullanıcı silinince oturum düşer', async () => {
  const o = new Oturum(new Depo(klasor()))
  const sifre = await o.sifreVer('ayca')
  assert.ok(await o.sifreDogru('ayca', sifre)); assert.ok(!(await o.sifreDogru('ayca', 'x'))); assert.ok(!(await o.sifreDogru('constructor', 'x')))
  const c = o.cerez('ayca').split(';')[0]
  assert.equal(o.kim(c), 'ayca'); assert.equal(o.kim(c.replace('ayca', 'baba')), null); assert.equal(o.kim(c, Date.now() + 31 * 864e5), null)
  await o.sifreVer('ayca'); assert.equal(o.kim(c), null)
})

const ORNEK = (ad: string) => new URL(`../../prototip/ornek/${ad}.pdf`, import.meta.url)
test('PDF tablosu sayfa sayfa, sütunları ayrık çıkar', async () => {
  const s = await pdfMetni(readFileSync(ORNEK('santrifuj-fan-katalogu')))
  assert.equal(s.length, 6); assert.ok(s[2].includes('SF-250 | 1.500–4.000 | 400–1.200'))
})
test('değerin sayfası bulunur, katalogda olmayan elenir', () => {
  const s = ['Kapak CE', 'Güç 5 kW\nBasınç 10 bar', 'Belge\nCE işareti']
  assert.equal(sayfaBul('10 bar', 'Basınç', s), 2); assert.equal(sayfaBul('CE', 'Belge', s), 3)
  assert.equal(sayfaBul('110 bar', 'Basınç', s), null); assert.equal(sayfaBul('0 bar', 'Basınç', s), null)
})
test('tek satır değeri sütun aralığına tamamlanır', () => {
  const t = 'Type | Airflow (m³/h) | Power (kW)\nAX-1 | 1,850 | 0.12\nAX-2 | 21,600 | 2.2\nAX-3 | 7,400 | 0.55\nNot'
  assert.equal(araligaTamamla('Debi (m³/h)', '1,850', t), '1,850–21,600 m³/h')
  assert.equal(araligaTamamla('Güç', '0.12 kW', t), '0.12–2.2 kW')
  assert.equal(araligaTamamla('Güç', '3 kW', t), '3 kW')
  assert.equal(araligaTamamla('Ses', '58', 'Type | Noise dB(A)\nA | 58\nB | 76'), '58–76 dB(A)')
  assert.equal(birimEkle('Power', '0.12–2.2', t), '0.12–2.2 kW')
  assert.equal(birimEkle('Debi', '400–1.200', 'Basınç\n400–1.200 Pa'), '400–1.200 Pa')
  assert.equal(coz('ÜRÜN: **Fan**\n- Debi (m³/h): 1,850\n- Güç: 77 kW', [t]).elenen, 1)
})
test('uzun katalogda ilk sayfalar ve teknik sayfalar seçilir', () => {
  const s = Array.from({ length: 40 }, (_, i) => (i === 30 ? 'Güç 5 kW, basınç 10 bar, debi 20 m³/h '.repeat(20) : 'Genel bilgi yazısı '.repeat(60)))
  const x = sayfaSec(s); assert.ok(x.includes(0) && x.includes(1) && x.includes(30) && x.length < 15)
})

// --- HTTP: gerçek SDK, taklit Claude sunucusu ---
let taban: string, sifre: string, kapat: () => void, cerez: string
const istek = (yol: string, a: RequestInit & { baslik?: Record<string, string> } = {}) => fetch(taban + yol, { redirect: 'manual', ...a, headers: { 'sec-fetch-site': 'same-origin', ...(cerez && { cookie: cerez }), ...a.baslik } })
const json = async (y: Response): Promise<any> => y.json()
before(async () => {
  const veri = klasor(), statik = klasor()
  writeFileSync(join(statik, 'index.html'), '<html lang="tr">UYGULAMA')
  writeFileSync(join(statik, 'giris.html'), '<p>{{hata}}</p><input value="{{kullanici}}"><script>1</script>')
  sifre = await new Oturum(new Depo(veri)).sifreVer('ost')
  const taklit = taklitClaude().listen(0); await once(taklit, 'listening')
  const okuyucu = taklitOkuyucu().listen(0); await once(okuyucu, 'listening')
  const claude = new Claude(new Anthropic({ apiKey: 'test', baseURL: `http://127.0.0.1:${(taklit.address() as AddressInfo).port}` }), 'claude-opus-5-6')
  const s = uygulama({ veri, statik, claude, sinir: 20, okuyucu: `http://127.0.0.1:${(okuyucu.address() as AddressInfo).port}` }).listen(0); await once(s, 'listening')
  taban = `http://127.0.0.1:${(s.address() as AddressInfo).port}`; cerez = ''
  kapat = () => { s.close(); taklit.close(); okuyucu.close() }
})
after(() => kapat())

test('girişsiz hiçbir şey açılmaz', async () => {
  for (const y of ['/', '/index.html', '/yok']) { const r = await istek(y); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/giris') }
  assert.equal((await istek('/api/durum')).status, 401)
  assert.equal((await istek('/api/arama', { method: 'POST', body: '{}' })).status, 401)
  assert.equal((await istek('/giris', { method: 'POST', body: 'x', baslik: { 'sec-fetch-site': 'same-site' } })).status, 403)
})
test('yanlış şifre kaçışlı ileti verir, çok deneme girişi kilitlemez', async () => {
  const dene = (kullanici: string, s: string) => istek('/giris', { method: 'POST', body: new URLSearchParams({ kullanici, sifre: s }) })
  const r = await dene('"><b>', 'x'); const m = await r.text()
  assert.equal(r.status, 401); assert.ok(m.includes('yanlış') && !m.includes('"><b>'))
  for (let i = 0; i < 15; i++) assert.equal((await dene('ost', 'x')).status, 401)
  assert.equal((await dene('ost', ` ${sifre} `)).status, 303)
})
test('giriş, katalog, araştırma ve kayıt', async () => {
  const g = await istek('/giris', { method: 'POST', body: new URLSearchParams({ kullanici: ' OST ', sifre }) })
  assert.equal(g.status, 303); cerez = g.headers.get('set-cookie')!.split(';')[0]
  assert.match(await (await istek('/')).text(), /data-kullanici="ost" data-arama="var"/)
  assert.equal((await istek('/api/katalog', { method: 'POST', body: 'metin' })).status, 415)
  const { id: kid, sayfa } = await json(await istek('/api/katalog', { method: 'POST', body: readFileSync(ORNEK('santrifuj-fan-katalogu')) }))
  assert.equal(sayfa, 6)
  let k; do { await new Promise((c) => setTimeout(c, 30)); k = await json(await istek(`/api/katalog/${kid}`)) } while (k.durum === 'suruyor')
  assert.deepEqual(k.sonuc.urunler[0].ozellikler, [{ ad: 'Hava debisi', deger: '1.500–45.000 m³/sa', sayfa: 3 }, { ad: 'Belge', deger: 'CE', sayfa: 6 }])
  assert.equal(k.sonuc.elenen, 1) // katalogda olmayan ağırlık yazılmadı

  const govde = JSON.stringify({ urunId: 'u1', ulke: 'IT', bilinen: [], urun: { ad: 'Fan', kullanim: '', hs: '8414.59', ozellikler: [] } })
  assert.equal((await istek('/api/arama', { method: 'POST', body: govde.replace('IT', 'XX') })).status, 400)
  const { id } = await json(await istek('/api/arama', { method: 'POST', body: govde }))
  let a; do { await new Promise((c) => setTimeout(c, 50)); a = await json(await istek(`/api/arama/${id}`)) } while (a.durum === 'suruyor')
  assert.equal(a.durum, 'bitti', a.hata)
  assert.deepEqual(a.firmalar.map((f: { eposta: string }) => f.eposta), ['info@esempio-aria.test', null])
  assert.equal(a.ilerleme.arama, 1)

  assert.equal((await istek('/api/durum', { method: 'PUT', body: '{"urunler":[]}' })).status, 200)
  assert.deepEqual((await json(await istek('/api/durum'))).durum, { urunler: [] })
  assert.match((await istek('/cikis', { method: 'POST' })).headers.get('set-cookie')!, /Max-Age=0/)
})
