import Anthropic from '@anthropic-ai/sdk'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { after, before, test } from 'node:test'
import { Butce, ButceDoldu, ucret } from './butce.ts'
import { Claude } from './claude.ts'
import { Depo } from './depo.ts'
import { anahtar, dogrula, kisisel, type HamFirma } from './dogrula.ts'
import { basliktanAd, birimEkle, coz, dayanakli, kullanimCumlesi, sayfaBul, sayfaSec } from './katalog.ts'
import { Oturum } from './oturum.ts'
import { PazarVerisi } from './pazar.ts'
import { uygulama } from './sunucu.ts'
import { onerler, urunTuru } from './bilgi.ts'
import { pdfOku, type Sayfa } from './pdf.ts'
import { aileler } from './tablo.ts'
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
  const s = (await pdfOku(readFileSync(ORNEK('santrifuj-fan-katalogu')))).map((x) => x.metin)
  assert.equal(s.length, 6); assert.ok(s[2].includes('SF-250 | 1.500–4.000 | 400–1.200'))
})
test('değerin sayfası bulunur, katalogda olmayan elenir', () => {
  const s = ['Kapak CE', 'Güç 5 kW\nBasınç 10 bar', 'Belge\nCE işareti']
  assert.equal(sayfaBul('10 bar', 'Basınç', s), 2); assert.equal(sayfaBul('CE', 'Belge', s), 3)
  assert.equal(sayfaBul('110 bar', 'Basınç', s), null); assert.equal(sayfaBul('0 bar', 'Basınç', s), null)
})
test('örnek kataloglarda tablodaki değerler doğru sayfadan okunur', async () => {
  const oku = async (ad: string) => Object.fromEntries(aileler(await pdfOku(readFileSync(ORNEK(ad))))[0].ozellikler.map((o) => [o.ad, `${o.deger}, s.${o.sayfa}`]))
  const fan = await oku('santrifuj-fan-katalogu'), es = await oku('plakali-esanjor-foyu'), fil = await oku('hava-filtreleri-2026')
  assert.equal(fan['Motor gücü'], '1,5–55 kW, s.4'); assert.equal(fan['Belge'], 'CE, s.6'); assert.equal(fan['Gövde malzemesi'], 'Boyalı çelik sac, s.5')
  assert.equal(es['Isıl kapasite'], '20–4.500 kW, s.2'); assert.equal(es['Çalışma basıncı'], 'En çok 16 bar, s.2')
  assert.equal(fil['Nominal debi'], '900–5.000 m³/sa, s.4'); assert.equal(fil['Standart'], 'ISO 16890, s.6')
})
/** Yazıdan sayfa kurar; hücreler " | " ile ayrılır, sütunlar 100 birim aralıklıdır. */
const kur = (m: string): Sayfa => ({ metin: m, satirlar: m.split('\n').map((s, i) => ({ y: i * 14, boy: 10, hucreler: s.split(' | ').map((metin, k) => ({ x: k * 100, son: k * 100 + Math.min(90, metin.length * 5), metin })) })) })
const DENEME = async (ad: string) => aileler(await pdfOku(readFileSync(new URL(`../ornek/${ad}.pdf`, import.meta.url))))
test('ürün aileleri model koduna göre ayrılır, İngilizce başlıklar çevrilir', () => {
  const [ax, rv, ...fazla] = aileler(['AX 2\nRV 3', 'Type | Airflow (m³/h) | Power (kW) | Sound dB(A)\nAX-1 | 1,850 | 0.12 | 58\nAX-2 | 21,600 | 2.2 | 76\nAX motor. Housing: cast iron. Class IP55.', 'Type | Voltage\nRV-1 | 230 V\nRV-2 | 400 V', 'Firma ISO 9001 belgelidir. Phone: 555'].map(kur))
  assert.equal(fazla.length, 0)
  assert.deepEqual(ax.ozellikler, [{ ad: 'Hava debisi', deger: '1,850–21,600 m³/h', sayfa: 2 }, { ad: 'Güç', deger: '0.12–2.2 kW', sayfa: 2 }, { ad: 'Koruma sınıfı', deger: 'IP55', sayfa: 2 }, { ad: 'Gövde malzemesi', deger: 'cast iron', sayfa: 2 }, { ad: 'Ses düzeyi', deger: '58–76 dB(A)', sayfa: 2 }])
  assert.deepEqual(rv.ozellikler, [{ ad: 'Gerilim', deger: '230–400 V', sayfa: 3 }])
})
test('modeller sütunlarda da olsa her model kendi değerini alır', async () => {
  const [a, ...fazla] = await DENEME('cevrik')
  assert.equal(fazla.length, 0); assert.deepEqual(a.modeller.map((m) => m.ad), ['HM-10', 'HM-20', 'HM-32', 'HM-50'])
  assert.deepEqual(a.modeller[2].degerler, { 'Maksimum debi': '16 m³/h', 'Basma yüksekliği': '78 mSS', 'Motor gücü': '4 kW', 'Besleme gerilimi': '380 V', 'Tank hacmi': '100 L', 'Emme / basma çapı': '2"', 'Ağırlık': '95 kg' })
})
test('iki satırlı başlık, ayrı birim satırı ve birleşik hücre doğru sütuna yazılır', async () => {
  const [g] = await DENEME('grup'), [p] = await DENEME('perde')
  assert.deepEqual(g.modeller[1], { ad: 'BLW 145 T', degerler: { 'Maksimum hava debisi': '145 m³/h', 'Maksimum basınç': '170 mbar', 'Motor gücü': '0,85 kW', 'Ölçü A': '285 mm', 'Ölçü B': '280 mm', 'Ölçü C': '310 mm', 'Ağırlık': '16 kg' } })
  assert.equal(p.modeller.length, 5); assert.equal(p.modeller[0].ad, 'HP 100 E')
  assert.deepEqual(p.modeller.map((m) => m.degerler.Besleme), ['400 / 50 V/Hz', '400 / 50 V/Hz', '400 / 50 V/Hz', '230 / 50 V/Hz', '230 / 50 V/Hz'])
})
test('farklı ürünler ayrılır, her ürün kendi modellerini taşır', async () => {
  const u = await DENEME('karma')
  assert.deepEqual(u.map((a) => [a.baslik, a.modeller.length, a.sayfalar.join()]), [['EKF Kanal Tipi Fan', 3, '3'], ['DP Dalgıç Pompa', 2, '4'], ['Plakalı Isı Eşanjörü', 0, '5'], ['Hava Perdesi', 3, '6']])
  assert.equal(u[1].ozellikler.find((o) => o.ad === 'Motor gücü')?.deger, '1,1–2,2 kW')
})
test('DN ölçüleri model sayılır, künyedeki malzeme ve standart doğru alana yazılır', () => {
  const [a] = aileler([kur('İki parçalı küresel vana\nGövde | AISI304 / AISI316\nConta | PTFE\nBağlantılar | EN1092-1 RF\nBasınç Sınıfı | PN63\nBoyutlar\nSınıf | DN | İnç | L | d | (N.m)\nPN63 | DN15 | 1/2″ | 75 | 15 | 10\nPN63 | DN20 | 3/4″ | 80 | 20 | 14')])
  assert.deepEqual(a.modeller, [{ ad: 'DN15', degerler: { 'Basınç sınıfı': 'PN63', 'Ölçü (inç)': '1/2″', 'Ölçü L': '75', 'Ölçü d': '15', Tork: '10 N.m' } }, { ad: 'DN20', degerler: { 'Basınç sınıfı': 'PN63', 'Ölçü (inç)': '3/4″', 'Ölçü L': '80', 'Ölçü d': '20', Tork: '14 N.m' } }])
  const o = Object.fromEntries(a.ozellikler.map((x) => [x.ad, x.deger]))
  assert.equal(o['Gövde malzemesi'], 'AISI304 / AISI316'); assert.equal(o['Conta malzemesi'], 'PTFE'); assert.equal(o['Bağlantı standardı'], 'EN1092-1 RF')
})
test('sayfada görünmeyen eski katman okunmaz', async () => {
  // Form nesnesi yalnızca 0-100 yüksekliğini gösterir; içindeki "Debi 999" kırpma alanının dışındadır.
  const f = 'BT /F 10 Tf 50 700 Td (Debi 999 bar) Tj ET BT /F 10 Tf 50 50 Td (Resim yazisi) Tj ET', g = 'BT /F 10 Tf 52 702 Td (Basinc 16 bar) Tj ET /X Do'
  const n = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 600 800]/Contents 4 0 R/Resources<</Font<</F 6 0 R>>/XObject<</X 5 0 R>>>>>>', `<</Length ${g.length}>>stream\n${g}\nendstream`, `<</Type/XObject/Subtype/Form/BBox[0 0 600 100]/Resources<</Font<</F 6 0 R>>>>/Length ${f.length}>>stream\n${f}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  const [s] = await pdfOku(Buffer.from(`%PDF-1.4\n${n.map((x, i) => `${i + 1} 0 obj${x}endobj`).join('\n')}\ntrailer<</Root 1 0 R/Size 7>>\n%%EOF`))
  assert.equal(s.metin, 'Basinc 16 bar\nResim yazisi')
})
test('HS kodu ve alıcılar ürün türünden önerilir, tanınmayan ürüne kod uydurulmaz', () => {
  const v = onerler('Dişli Küresel Vana', '', 'Gıda ve kimya tesislerinde kullanılır.')
  assert.equal(v.hs, '8481.80'); assert.match(v.alici, /toptancıları.*\nSektörler: gıda ve içecek üretimi, kimya/s)
  assert.equal(onerler('BALL VALVES', '', '').hs, '8481.80'); assert.equal(urunTuru('Fan coil ünitesi'), '8415.83'); assert.equal(urunTuru('Santrifüj fan'), '8414.59')
  assert.deepEqual(onerler('Seramik biblo', '', 'Enerji kazanımı sağlar'), { hs: '', hsAd: '', alici: 'Sektörler: enerji, petrol ve gaz tesisleri.' })
})
test('modelin yazdığı değer yalnızca PDF’te varsa alınır', () => {
  const r = coz('ÜRÜN: Fan\n- **Power**: 5\n- Ağırlık: 999 kg\n- Model: 5 kW', ['Fan 5 kW'])
  assert.deepEqual(r, { ozellikler: [{ ad: 'Güç', deger: '5 kW', sayfa: 1 }], elenen: 1 })
  assert.equal(coz('- Debi: 450 L/s', ['Dakikada 450 litreye kadar su basar.']).ozellikler.length, 0)
  assert.equal(coz('- Ölçü: 32 kg', ['Pompa 32 kg ağırlığındadır.']).ozellikler[0].ad, 'Ağırlık')
  assert.ok(dayanakli('Fabrika havalandırması için kullanılır', 'Fabrikalarda havalandırma')); assert.ok(!dayanakli('Tarım işletmeleri satın alır', 'Fabrikalarda havalandırma'))
  assert.equal(basliktanAd('RV Series Roof Ventilators\nVertical units', 'RV'), 'Çatı tipi fan')
  assert.equal(kullanimCumlesi('Başlık\nVertical units for kitchens,\nfactories and car parks. Bird guard.'), 'Vertical units for kitchens, factories and car parks.')
  assert.deepEqual(aileler([kur('Motor 1,5 kW, pompa 32 kg.')])[0].ozellikler.map((o) => o.deger), ['1,5 kW', '32 kg'])
  assert.equal(birimEkle('400–1.200', 'Basınç\n400–1.200 Pa'), '400–1.200 Pa')
})
test('uzun katalogda ilk sayfalar ve teknik sayfalar seçilir', () => {
  const s = Array.from({ length: 40 }, (_, i) => (i === 30 ? 'Güç 5 kW, basınç 10 bar, debi 20 m³/h '.repeat(20) : 'Genel bilgi yazısı '.repeat(60)))
  const x = sayfaSec(s); assert.ok(x.includes(0) && x.includes(1) && x.includes(30) && x.length < 15)
})

// --- HTTP: gerçek SDK, taklit Claude sunucusu ---
let plus = true
let taban: string, sifre: string, kapat: () => void, cerez: string
const istek = (yol: string, a: RequestInit & { baslik?: Record<string, string> } = {}) => fetch(taban + yol, { redirect: 'manual', ...a, headers: { 'sec-fetch-site': 'same-origin', ...(cerez && { cookie: cerez }), ...a.baslik } })
const json = async (y: Response): Promise<any> => y.json()
before(async () => {
  const veri = klasor(), statik = klasor()
  writeFileSync(join(statik, 'index.html'), '<html lang="tr">UYGULAMA')
  writeFileSync(join(statik, 'giris.html'), '<title>{{baslik}}</title><body class="{{sinif}}">{{icerik}}<script>1</script>'); writeFileSync(join(statik, 'yonetim.html'), '<script type="module">3</script>')
  writeFileSync(join(statik, 'tanitim.html'), '<h1>TANITIM</h1><script>2</script>'); writeFileSync(join(statik, 'onizleme.png'), 'png')
  sifre = await new Oturum(new Depo(veri)).sifreVer('ost')
  const taklit = taklitClaude().listen(0); await once(taklit, 'listening')
  const okuyucu = taklitOkuyucu().listen(0); await once(okuyucu, 'listening')
  const claude = new Claude(new Anthropic({ apiKey: 'test', baseURL: `http://127.0.0.1:${(taklit.address() as AddressInfo).port}` }), 'claude-opus-5-6')
  // Ticaret kaydı ve firma rehberi: küçük, kurgusal dosyalar
  const kayit = gzipSync(JSON.stringify({ d: [10, 20], t: [1, 2], u: { IT: [[5, 9], [1, 2], 3.5, null, [['CN', 6, 2, 3]]] } }))
  writeFileSync(join(statik, 'pazar.dat'), Buffer.concat([Buffer.from('xx'), kayit]))
  writeFileSync(join(statik, 'pazar.json'), JSON.stringify({ surum: 'deneme', revizyon: '2017', yillar: [2023, 2024], urunler: { 841459: [2, kayit.length, 20], 841451: [0, 1, 90] } }))
  writeFileSync(join(statik, 'surum.json'), '{"tarih":"2026-12-16"}')
  writeFileSync(join(statik, 'IT.tsv.gz'), gzipSync('i\tA\tROMA\thttp://a.it\ni\tB\tRoma\thttp://b.it\nd\tC\t\thttp://c.it\ng\tD\tMilano\thttp://d.it\n'))
  const s = uygulama({ pazar: new PazarVerisi(statik), plusVar: () => plus, veri, statik, claude, sinir: 20, okuyucu: `http://127.0.0.1:${(okuyucu.address() as AddressInfo).port}`, firmaVerisi: statik, posta: { acik: false, gonder: async () => false }, paytr: null, site: 'https://ornek.test', ekipEposta: [] }).listen(0); await once(s, 'listening')
  taban = `http://127.0.0.1:${(s.address() as AddressInfo).port}`; cerez = ''
  kapat = () => { s.close(); taklit.close(); okuyucu.close() }
})
after(() => kapat())

test('girişsiz hiçbir şey açılmaz', async () => {
  for (const y of ['/index.html', '/yok']) { const r = await istek(y); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/giris') }
  assert.equal((await istek('/api/durum')).status, 401)
  assert.equal((await istek('/api/arama', { method: 'POST', body: '{}' })).status, 401)
  assert.equal((await istek('/giris', { method: 'POST', body: 'x', baslik: { 'sec-fetch-site': 'same-site' } })).status, 403)
})
test('tanıtım sayfası girişsiz açılır', async () => {
  const r = await istek('/')
  assert.equal(r.status, 200); assert.match(await r.text(), /TANITIM/); assert.equal(r.headers.get('x-robots-tag'), null); assert.match(r.headers.get('content-security-policy')!, /script-src 'sha256-/)
  assert.equal((await istek('/onizleme.png')).headers.get('content-type'), 'image/png')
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
  assert.match(await (await istek('/')).text(), /data-kullanici="ost" data-arama="ucretli"/)
  assert.equal((await istek('/api/katalog', { method: 'POST', body: 'metin' })).status, 415)
  const { id: kid, sayfa } = await json(await istek('/api/katalog', { method: 'POST', body: readFileSync(ORNEK('santrifuj-fan-katalogu')) }))
  assert.equal(sayfa, 6)
  let k; do { await new Promise((c) => setTimeout(c, 30)); k = await json(await istek(`/api/katalog/${kid}`)) } while (k.durum === 'suruyor')
  assert.equal(k.sonuc.urunler[0].ad, 'Endüstriyel santrifüj fan'); assert.match(k.sonuc.urunler[0].kullanim, /^Fabrika havalandırması, toz toplama/)
  assert.equal(k.sonuc.urunler[0].hs, '8414.59'); assert.equal(k.sonuc.urunler[0].hsOneri, true); assert.equal(k.sonuc.urunler[0].modeller.length, 5)
  assert.deepEqual(k.sonuc.urunler[0].ozellikler.slice(0, 2), [{ ad: 'Hava debisi', deger: '1.500–45.000 m³/sa', sayfa: 3 }, { ad: 'Toplam basınç', deger: '400–3.200 Pa', sayfa: 3 }])

  const govde = JSON.stringify({ urunId: 'u1', ulkeler: ['IT', 'DE'], bilinen: {}, urun: { ad: 'Fan', kullanim: '', hs: '8414.59', ozellikler: [] } })
  assert.equal((await istek('/api/arama', { method: 'POST', body: govde.replace('IT', 'XX') })).status, 400)
  const { isler } = await json(await istek('/api/arama', { method: 'POST', body: govde })), id = isler[0].id
  assert.deepEqual(isler.map((x: { ulke: string }) => x.ulke), ['IT', 'DE']); assert.equal((await json(await istek(`/api/arama/${isler[1].id}`))).durum, 'sirada')
  assert.equal((await istek('/api/arama', { method: 'POST', body: govde })).status, 409)
  let a; do { await new Promise((c) => setTimeout(c, 50)); a = await json(await istek(`/api/arama/${id}`)) } while (a.durum === 'suruyor')
  assert.equal(a.durum, 'bitti', a.hata)
  assert.deepEqual(a.firmalar.map((f: { eposta: string }) => f.eposta), ['info@esempio-aria.test', null])
  assert.equal(a.ilerleme.arama, 1)
  let b; do { await new Promise((c) => setTimeout(c, 50)); b = await json(await istek(`/api/arama/${isler[1].id}`)) } while (b.durum !== 'bitti' && b.durum !== 'hata')
  assert.equal(b.durum, 'bitti', b.hata); assert.equal(b.ulke, 'DE')

  assert.equal((await istek('/api/durum', { method: 'PUT', body: '{"urunler":[]}' })).status, 200)
  assert.deepEqual((await json(await istek('/api/durum'))).durum, { urunler: [] })
  assert.match((await istek('/cikis', { method: 'POST' })).headers.get('set-cookie')!, /Max-Age=0/)
})
test('pazar analizi: kayıt, yakın kod, alıcı segmenti ve paket denetimi', async () => {
  const giris = await istek('/giris', { method: 'POST', body: new URLSearchParams({ kullanici: 'ost', sifre }) }), cookie = giris.headers.get('set-cookie')!.split(';')[0]
  const al = (yol: string) => istek(yol, { baslik: { cookie } })
  const v = await json(await al('/api/pazar?hs=8414.59.20'))
  assert.equal(v.veri.hs, '841459'); assert.deepEqual(v.veri.u.IT[4], [['CN', 6, 2, 3]]); assert.deepEqual(v.yakin, [])
  assert.deepEqual(await json(await al('/api/pazar?hs=8414')), { veri: null, yakin: [{ hs: '841451', dunya: 90 }, { hs: '841459', dunya: 20 }] })
  assert.deepEqual(await json(await al('/api/pazar?hs=__proto__')), { veri: null, yakin: [] })
  const s = await json(await al('/api/segment?ulke=IT&ad=Santrif%C3%BCj%20fan&hs=8414.59'))
  assert.deepEqual(s.segmentler, [{ ad: 'iklimlendirme', ilgi: 'Yüksek', kayit: 2, sehirler: [['Roma', 2]] }, { ad: 'toptan ticaret ve dağıtım', ilgi: 'Orta', kayit: 1, sehirler: [] }])
  assert.equal((await json(await al('/api/segment?ulke=IT&ad=zzz&hs='))).tur, false)
  assert.equal((await al('/api/segment?ulke=../IT')).status, 400)
  plus = false
  for (const y of ['/api/pazar?hs=841459', '/api/segment?ulke=IT']) { const r = await al(y); assert.equal(r.status, 402); assert.equal((await json(r)).kod, 'paket') }
  assert.match(await (await al('/')).text(), /data-plus="yok"/)
  plus = true
  assert.equal((await istek('/api/pazar?hs=841459', { baslik: { cookie: '' } })).status, 401)
})
