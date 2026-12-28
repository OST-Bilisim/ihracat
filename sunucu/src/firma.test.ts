import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { aramaTuru } from './bilgi.ts'
import { kokListesi } from './faaliyet.ts'
import { elendi, genelEposta, sabitHat, ucretsizAra } from './firma.ts'
import { icAdres, yasaklar } from './getir.ts'
import { bosCiftler, dilSayisi, duz, TERIM_ANAHTARLARI, terimler, ULKE_DILI } from './terim.ts'

test('her ürün türünün sekiz dilde karşılığı var ve kalıplar kurulabiliyor', () => {
  for (const a of TERIM_ANAHTARLARI) { assert.equal(dilSayisi(a), 8, a); for (const u of Object.keys(ULKE_DILI)) terimler(a, u) }
})
test('iki anlamlı adlar terim listesinde var, sektör kökleri aransa bulunur', () => {
  assert.deepEqual(bosCiftler(), []); assert.deepEqual(kokListesi().filter(([a]) => /[A-ZğışçöüəĞİŞ]/.test(a)), [])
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
  'https://www.dagitici.test/contatti': '<p>Tel. 051 5550101</p><a href="mailto:info@dagitici.test">scrivici</a> mario.rossi@dagitici.test',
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
  const i = f.find((x) => x.ad === 'Idraulica Ilgisiz')!; assert.equal(i.eksenler!.teknik.puan, null); assert.match(i.urunNedeni, /görülmedi/); assert.equal(i.sehir, null)
  assert.ok(!acilan.some((u) => u.includes('pizza'))); assert.deepEqual(await ara(), [])
})

// Kullanıcının canlı denemesindeki yanlış örnekler ve benzerleri. [ad, faaliyet grubu, sayfa başlığı, tanıtım, menü, yazı]
type Sahte = [string, string, string, string, string[], string]
async function dene(ulke: string, ad: string, sahte: Record<string, Sahte>, ek: { kullanim?: string; ozellikler?: { ad: string; deger: string }[]; yeniden?: string[] } = {}) {
  const k = mkdtempSync(join(tmpdir(), 'firma-'))
  writeFileSync(join(k, 'surum.json'), '{"tarih":"2026-12-16"}')
  writeFileSync(join(k, `${ulke}.tsv.gz`), gzipSync(Object.entries(sahte).map(([s, x]) => `${x[1]}\t${x[0]}\t\thttps://${s}.test`).join('\n')))
  const f = await ucretsizAra(k, { ulke, bilinen: [], yeniden: ek.yeniden, urun: { ad, hs: '', kullanim: ek.kullanim ?? '', ozellikler: ek.ozellikler ?? [] } }, { ulkeKodu: ulke, atla: new Set() }, '2026-12-28', () => {}, async (u) => {
    const x = sahte[new URL(u).hostname.replace('.test', '')]
    return x && new URL(u).pathname === '/' ? { url: u, html: `<title>${x[2]}</title><meta name="description" content="${x[3]}">${x[4].map((m, i) => `<a href="/s${i}">${m}</a>`).join('')}<p>${x[5]} ${'Bizimlə əlaqə saxlayın. '.repeat(12)}</p><a href="mailto:info@${new URL(u).hostname}">e</a>` } : null
  })
  return Object.fromEntries(f.map((x) => [new URL(x.site).hostname.replace('.test', ''), x]))
}
type F = Awaited<ReturnType<typeof dene>>[string]
const puanlar = (f: F) => [f.eksenler!.sektor.puan, f.eksenler!.teknik.puan, f.eksenler!.rol.puan]
/** Arayüzdeki "Yüksek uyum" kuralı (prototip/src/puan.ts): üç puan da en az 75 */
const yuksek = (f: F) => puanlar(f).every((p) => (p ?? 0) >= 75)

const VINC: Sahte = ['Kran Servis Baku', 'm', 'Kran icarəsi və satışı - rəsmi diler', 'Avtokran, qüllə kran və ekskavator satışı. XCMG rəsmi dileri', ['Kranlar', 'Avtokran', 'Ekskavator', 'Buldozer', 'Əlaqə'], 'Kran 25 ton, kran 50 ton, kran 100 ton. Kran icarəsi, kran satışı, kran servisi. Xüsusi texnika. Su nasosu olan ekskavator. Kran kran kran kran.']
const DEMIR: Sahte = ['Baku Armatur Zavodu', 'm', 'İnşaat armaturu istehsalı', 'Azərbaycanda A500C polad armatur istehsalçısı və topdan satışı', ['Armatur', 'Katanka', 'Şveller', 'Əlaqə'], 'Armatur Ø10 mm, armatur Ø12 mm, armatur A500C, armatur A400. Metal prokat, boru, profil. Armatur topdan satış.']
const LAZER: Sahte = ['Lazer Klapan Estetik', 'z', 'Lazer epilyasiya aparatlarının satışı', 'Kosmetoloji avadanlıq və lazer epilyasiya cihazlarının rəsmi distribütoru', ['Lazer aparatları', 'Kosmetologiya', 'Klinikalar üçün'], 'Lazer epilyasiya cihazı, soyutma sistemi, su filtri, ventil və klapan ehtiyat hissələri. Lazer aparatı, gözəllik salonları.']
const VANACI: Sahte = ['Santex Boru', 'h', 'Santexnika və boru sistemləri', 'Kran, klapan, siyirtmə və fitinqlərin rəsmi distribütoru', ['Kranlar', 'Klapanlar', 'Siyirtmələr', 'Boru və fitinqlər', 'Əlaqə'], 'Su təchizatı və kanalizasiya üçün kranlar. Küreli kran PN 16, DN 50, paslanmayan AISI 316. Sənaye müəssisələri və zavodlar üçün.']
test('Azerbaycan: vana araştırmasında vinç, inşaat demiri ve lazer epilasyon satıcısı aday olmaz', async () => {
  const f = await dene('AZ', 'Küresel vana', { vinc: VINC, demir: DEMIR, lazer: LAZER, vanaci: VANACI, bosluk: ['Kran MMC', 'z', 'Kran MMC', 'Kran satışı', ['Kran'], 'Kran kran kran kran kran kran.'] }, { ozellikler: [{ ad: 'Basınç', deger: 'PN 16' }] })
  for (const k of ['vinc', 'demir', 'lazer']) assert.ok(!f[k] || elendi(f[k]), `${k}: ${f[k]?.urunNedeni}`)
  assert.match(f.vinc.urunNedeni, /vinç ve iş makinesi.*[Kk]ran/); assert.ok(!f.bosluk || !yuksek(f.bosluk))
  assert.ok(yuksek(f.vanaci), JSON.stringify(f.vanaci)); assert.equal(f.vanaci.tur, 'Distribütör')
  assert.deepEqual(puanlar(f.vanaci), [100, 100, 100])
})
test('üç puan ayrı verilir, firma birden fazla kategori alır, adı pompa olan başka ürünler sayılmaz', async () => {
  const f = await dene('AZ', 'Paslanmaz çelik yatay santrifüj pompa', {
    tam: ['Aqua Nasos', 's', 'Nasos və su təchizatı', 'Santrifuqa nasoslarının rəsmi distribütoru, layihə və quraşdırma', ['Nasoslar', 'Borular', 'Quraşdırılması'], 'Su nasosları 0,75 kW, 7,5 kW. Quraşdırılması və servis. AISI 316, DN50, DN40. Kanalizasiya, su təmizləmə. Sənaye müəssisələri.'],
    isipompa: ['İqlim Servis', 'i', 'İstilik nasosu və kondisioner', 'Kondisioner və istilik nasosları satışı', ['İstilik nasosu', 'Kondisionerlər', 'Ventilyasiya'], 'İstilik nasosları, kondisioner, ventilyasiya, havalandırma. İstilik nasosu quraşdırılması.'],
    yakit: ['Oil Servis', 'c', 'Yanacaq avadanlığı', 'Yanacaq nasosları, neft və qaz avadanlığı', ['Yanacaq nasosları', 'Neft avadanlığı'], 'Yanacaq nasosu, benzin nasosu, neft məhsulları, qaz avadanlığı.'],
    satici: ['Nasos Evi', 'z', 'Su nasosları və borular', 'Nasos satışı', ['Nasoslar', 'Borular'], 'Nasos, boru, fitinq və su çənlərinin satışı.'],
    klima: ['Klima Bakı', 'i', 'Kondisioner və ventilyasiya', 'Kondisionerlərin rəsmi distribütoru', ['Kondisionerlər', 'Ventilyasiya'], 'Kondisioner, ventilyasiya, havalandırma. Su nasosu da var.'],
  }, { kullanim: 'Endüstriyel tesislerde temiz suyun basılması', ozellikler: [{ ad: 'Gövde', deger: 'AISI316 paslanmaz çelik' }, { ad: 'Emiş', deger: 'DN50' }, { ad: 'Motor gücü', deger: '3 kW' }] })
  assert.deepEqual(puanlar(f.tam), [100, 100, 100]); assert.deepEqual(f.tam.turler, ['Distribütör', 'Proje firması'])
  assert.match(f.tam.teknik.find((t) => t.ozellik === 'Motor gücü')!.deger, /0,75 ile 7,5 kW/)
  assert.deepEqual(f.satici.turler, ['Satıcı']); assert.ok(!yuksek(f.satici) && !elendi(f.satici))
  for (const k of ['isipompa', 'yakit']) assert.ok(!f[k] || (f[k].eksenler!.teknik.puan ?? 0) < 50, `${k}: ${JSON.stringify(f[k]?.eksenler)}`)
  assert.ok(!f.klima || !yuksek(f.klima), JSON.stringify(f.klima?.eksenler))
})
test('anlam ürüne göre değişir: vinç araştırmasında vinççi uygun, vanacı değildir', async () => {
  const f = await dene('AZ', 'Köprülü vinç', { vinc: [...VINC.slice(0, 4), ['Körpülü kranlar', 'Avtokran'], VINC[5] + ' Körpülü kran və kran-balka, zavodlar üçün.'] as Sahte, vanaci: VANACI }, { kullanim: 'Fabrika ve atölyeler' })
  assert.ok(!elendi(f.vinc) && f.vinc.urunPuani! >= 75, f.vinc.urunNedeni); assert.ok(!f.vanaci || elendi(f.vanaci))
})
test('başka dil ve ürünlerdeki iki anlamlı adlar', async () => {
  const it = await dene('IT', 'Santrifüj pompa', { cenaze: ['Pompe Funebri Rossi', 's', 'Pompe funebri Rossi', 'Onoranze funebri, pompe funebri e cremazioni', ['Pompe funebri', 'Servizi'], 'Pompe funebri a Roma. Pompe funebri 24 ore. Assicurazioni.'], pompaci: ['Idro Pompe', 's', 'Pompe centrifughe ed elettropompe', 'Distributore di elettropompe e pompe per irrigazione', ['Pompe', 'Elettropompe', 'Valvole'], 'Pompe per acquedotti, irrigazione, trattamento acque e industria. Tubazioni e raccordi.'] })
  assert.ok(!it.cenaze || elendi(it.cenaze), it.cenaze?.urunNedeni); assert.ok(yuksek(it.pompaci), JSON.stringify(it.pompaci))
  const pl = await dene('PL', 'Radyatör', { oto: ['Auto Radiator', 'q', 'Grzejnik i radiatory samochodowe', 'Hurtownia części samochodowych', ['Części samochodowe', 'Opony', 'Warsztat samochodowy'], 'Grzejnik samochodowy, pompy, opony, autoserwis.'], isi: ['Termo Hurt', 'p', 'Grzejniki i kotły', 'Hurtownia ogrzewania i instalacji sanitarnych', ['Grzejniki', 'Kotły', 'Rury'], 'Grzejniki stalowe do budynków, ogrzewanie, hydraulika.'] })
  assert.ok(!pl.oto || elendi(pl.oto), pl.oto?.urunNedeni); assert.ok(yuksek(pl.isi), JSON.stringify(pl.isi))
  const ru = await dene('UZ', 'Endüstriyel mikser', { santex: ['Смеситель Сантех', 'p', 'Смесители для ванной', 'Сантехника: смесители и унитазы оптом', ['Смесители', 'Унитазы'], 'Смеситель для кухни, сантехника, трубы, душ.'] })
  assert.ok(!ru.santex || !yuksek(ru.santex), ru.santex?.urunNedeni)
})
test('eski yöntemle bulunan firmaya rehber sırası ne olursa olsun yeniden bakılır', async () => {
  const eski: Sahte = [...VINC]; eski[0] = 'Mərkəz MMC'; eski[1] = 'l'
  assert.equal((await dene('AZ', 'Küresel vana', { eski, vanaci: VANACI })).eski, undefined)
  assert.ok(elendi((await dene('AZ', 'Küresel vana', { eski, vanaci: VANACI }, { yeniden: ['https://eski.test'] })).eski))
})
