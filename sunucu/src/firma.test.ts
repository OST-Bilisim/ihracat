import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { aramaTuru } from './bilgi.ts'
import { genelEposta, sabitHat, ucretsizAra } from './firma.ts'
import { icAdres, yasaklar } from './getir.ts'
import { dilSayisi, duz, TERIM_ANAHTARLARI, terimler, ULKE_DILI } from './terim.ts'

test('her ürün türünün sekiz dilde karşılığı var ve kalıplar kurulabiliyor', () => {
  for (const a of TERIM_ANAHTARLARI) { assert.equal(dilSayisi(a), 8, a); for (const u of Object.keys(ULKE_DILI)) terimler(a, u) }
})
test('terimler çekimli, aksansız ve bileşik yazımı bulur', () => {
  const var_ = (a: string, u: string, m: string) => { const t = terimler(a, u).asil; t.lastIndex = 0; return t.test(duz(m)) }
  assert.ok(var_('vana', 'IT', 'Valvole a sfera')); assert.ok(var_('vana', 'DE', 'Industriearmaturen und KUGELHÄHNE')); assert.ok(var_('vana', 'RO', 'robineti cu bila')); assert.ok(var_('vana', 'AZ', 'Шаровые краны')); assert.ok(var_('fan', 'PL', 'wentylatory promieniowe'))
  assert.ok(!var_('fan', 'AE', 'our fantastic team')); assert.ok(!var_('vana', 'IT', 'salvataggio'))
  const m = 'İŞ ₺ Ölçü ǅ 👍 valvola'; assert.equal(duz(m).length, m.length)
})
test('ürün türü ad, HS kodu ve kullanımdan bulunur', () => {
  assert.deepEqual(aramaTuru('Küresel Vana', '', ''), { grup: 'vana', terim: 'vana' })
  assert.equal(aramaTuru('KV-200', '8481.80', '')?.terim, 'vana'); assert.equal(aramaTuru('X', '841459', '')?.terim, 'fan'); assert.equal(aramaTuru('X', '', ''), null)
})
test('iç ağ adresleri engellenir', () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '172.17.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '64:ff9b::a00:1', '2002:7f00:1::']) assert.ok(icAdres(a), a)
  for (const a of ['8.8.8.8', '2a00:1450:4001:80b::200e']) assert.ok(!icAdres(a), a)
})
test('robots.txt kuralları', () => {
  const y = yasaklar('User-agent: *\nDisallow: /admin\nAllow: /admin/urun\nDisallow: /*.pdf$\n\nUser-agent: kotu\nDisallow: /')
  assert.deepEqual(['/', '/admin/x', '/admin/urun/1', '/a'].map(y), [false, true, false, false])
  assert.ok(yasaklar('User-agent: *\nDisallow: /')('/')); assert.ok(!yasaklar('')('/'))
})
test('yalnızca genel e-posta ve sabit hat alınır', () => {
  const s = 'https://www.esempio-valvole.it'
  assert.equal(genelEposta(['mario.rossi@esempio-valvole.it', 'info@baska.it', 'Vendite@esempio-valvole.it'], s), 'vendite@esempio-valvole.it')
  assert.equal(genelEposta(['mario@esempio-valvole.it', 'logo@2x.png'], s), null); assert.equal(genelEposta(['esempiovalvole@gmail.com'], s), 'esempiovalvole@gmail.com')
  assert.equal(sabitHat(['+39 333 1234567', '+39 051 5550101'], 'IT'), '+39 0515550101'); assert.equal(sabitHat(['+49 (0)171 1234567', '+49 (0)89 123456'], 'DE'), '+49 89123456'); assert.equal(sabitHat(['+44 20 1234567'], 'DE'), null)
})

const SITELER: Record<string, string> = {
  'https://www.dagitici.test/': `<title>Dagitici Srl - forniture idrauliche</title><meta name="description" content="Distributore di materiale idraulico per l'industria dal 1980"><script>var x = "valvole"</script><p>${'Forniture industriali. '.repeat(20)}</p><a href="/prodotti/valvole-a-sfera">Valvole a sfera</a><a href="/contatti">Contatti</a>`,
  'https://www.dagitici.test/prodotti/valvole-a-sfera': '<h1>Valvole a sfera in acciaio inox</h1><p>Siamo distributori di valvole a sfera AISI 316, PN 16.</p>',
  'https://www.dagitici.test/contatti': '<p>Tel. +39 051 5550101</p><a href="mailto:info@dagitici.test">scrivici</a> mario.rossi@dagitici.test',
  'https://uretici.test/': `<title>Uretici valvole</title><p>Produttore di valvole a sfera. Siamo produttori di valvole. ${'Qualità italiana. '.repeat(20)}</p>`,
  'https://yasakli.test/': `<p>valvole ${'testo '.repeat(80)}</p>`, 'https://yasakli.test/robots.txt': 'User-agent: *\nDisallow: /',
  'https://ilgisiz.test/': `<title>Idraulica Ilgisiz</title><p>${'Installazione impianti e montaggio bagni. '.repeat(20)}</p>`,
}
test('ücretsiz araştırma siteleri açar, rakibi ayırır, uydurmaz', async () => {
  const k = mkdtempSync(join(tmpdir(), 'firma-'))
  writeFileSync(join(k, 'surum.json'), '{"tarih":"2026-12-16"}')
  writeFileSync(join(k, 'IT.tsv.gz'), gzipSync(['h\tDagitici Idraulica\tBologna\thttps://www.dagitici.test', 'm\tUretici Valvole\tLecco\thttps://uretici.test', 'p\tYasakli Valvole\tRoma\thttps://yasakli.test', 'p\tIdraulica Ilgisiz\t\thttps://ilgisiz.test', 'p\tValvole Kapali\tRoma\thttps://kapali.test', 'z\tPizzeria\tRoma\thttps://pizza.test'].join('\n')))
  const acilan: string[] = [], atla = new Set<string>()
  const istek = { ulke: 'İtalya', bilinen: [], urun: { ad: 'Küresel vana', kullanim: '', hs: '', ozellikler: [{ ad: 'Gövde', deger: 'AISI 316' }, { ad: 'Basınç', deger: 'PN 40' }] } }
  const ara = () => ucretsizAra(k, istek, { ulkeKodu: 'IT', atla }, '2026-12-28', () => {}, async (u) => { acilan.push(u); return SITELER[u] ? { url: u, html: SITELER[u] } : null })
  // Listedeki adresler sonunda / olmadan yazılır; sahte siteler ikisini de kabul eder.
  for (const u of Object.keys(SITELER)) if (new URL(u).pathname === '/') SITELER[u.slice(0, -1)] = SITELER[u]
  const f = await ara(), d = f.find((x) => x.ad === 'Dagitici Idraulica')!
  assert.deepEqual(f.map((x) => x.ad).sort(), ['Dagitici Idraulica', 'Idraulica Ilgisiz', 'Uretici Valvole'])
  assert.equal(d.tur, 'Distribütör'); assert.equal(d.urunPuani, 100); assert.equal(d.guven, 'Yüksek'); assert.equal(d.eposta, 'info@dagitici.test'); assert.equal(d.telefon, '+39 0515550101')
  assert.match(d.urunNedeni, /[Vv]alvole a sfera/); assert.equal(d.kanit[0].url, 'https://www.dagitici.test/prodotti/valvole-a-sfera')
  assert.deepEqual(d.teknik, [{ ozellik: 'Gövde', deger: 'Sitesinde AISI 316 geçiyor', uyum: 'uyar' }])
  const r = f.find((x) => x.ad === 'Uretici Valvole')!; assert.equal(r.tur, 'Rakip üretici'); assert.equal(r.rolPuani, 0)
  const i = f.find((x) => x.ad === 'Idraulica Ilgisiz')!; assert.equal(i.guven, 'Düşük'); assert.equal(i.urunPuani, 50); assert.match(i.urunNedeni, /görülmedi/); assert.equal(i.sehir, null)
  assert.ok(!acilan.some((u) => u.includes('pizza'))); assert.deepEqual(await ara(), [])
})
