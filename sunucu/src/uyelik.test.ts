import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { Ayarlar } from './ayarlar.ts'
import { Depo } from './depo.ts'
import type { Posta } from './eposta.ts'
import { Giden } from './giden.ts'
import { METINLER, OLCUM_ONAYI } from './metinler.ts'
import { Oturum } from './oturum.ts'
import { ayEkle, PAKETLER, pencere, tutar } from './paketler.ts'
import { istekFormu, paytrAyari } from './paytr.ts'
import { uygulama } from './sunucu.ts'
import { taklitOkuyucu } from './taklit.ts'
import { Uyelik } from './uyelik.ts'
import { hatirlat, neden } from './yonetim.ts'

const klasor = () => mkdtempSync(join(tmpdir(), 'uye-')), GUN = 864e5
const PAYTR = { no: '1', anahtar: 'gizli-anahtar', tuz: 'gizli-tuz', test: true }
let taban = '', depo: Depo, uyelik: Uyelik, kapat: () => void, kutu: Posta[] = [], paytrIstegi: URLSearchParams | null = null, paytrYanit: object = { status: 'success', token: 'abc123' }, ipNo = 0

const istek = (yol: string, a: RequestInit & { cerez?: string; baslik?: Record<string, string> } = {}) => fetch(taban + yol, { redirect: 'manual', ...a, headers: { 'sec-fetch-site': 'same-origin', 'x-forwarded-for': `10.0.0.${ipNo}`, ...(a.cerez && { cookie: a.cerez }), ...a.baslik } })
const form = (yol: string, v: Record<string, string>, cerez = '') => istek(yol, { method: 'POST', body: new URLSearchParams(v), cerez })
const api = async (cerez: string, yol: string, v?: object): Promise<{ s: number; v: any }> => { const y = await istek(yol, { cerez, ...(v && { method: 'POST', body: JSON.stringify(v) }) }); return { s: y.status, v: await y.json() } }
const baglanti = (konu: RegExp) => new URL(kutu.findLast((p) => konu.test(p.konu))!.metin.match(/https:\S+/)![0])
const girisYap = async (kullanici: string, sifre: string) => { const y = await form('/giris', { kullanici, sifre }); assert.equal(y.status, 303, await y.text()); return y.headers.get('set-cookie')!.split(';')[0] }
const KAYIT = { ad: 'Ali Veli', firma: 'Fan <A.Ş.>', telefon: '0532 111 22 33', sifre: 'uzun-bir-sifre', kosul: '1', paket: 'basic' }
async function uyeAc(eposta: string) {
  assert.equal((await form('/kayit', { ...KAYIT, paket: '', eposta })).status, 303)
  assert.equal((await form('/dogrula', { k: baglanti(/doğrulayın/).searchParams.get('k')! })).status, 200)
  return { cerez: await girisYap(eposta, KAYIT.sifre), id: uyelik.epostadan(eposta)!.id }
}
const FATURA = { unvan: 'Fan A.Ş.', vergiDairesi: 'Ostim', vergiNo: '1234567890', adres: 'Ankara', telefon: '05321112233', ticari: true, satis: true }
const bildir = (oid: string, status: string, tutar: string, ek: Record<string, string> = {}) => fetch(`${taban}/paytr/bildirim`, { method: 'POST', body: new URLSearchParams({ merchant_oid: oid, status, total_amount: tutar, payment_amount: tutar, currency: 'TL', test_mode: '1', hash: createHmac('sha256', PAYTR.anahtar).update(`${oid}${PAYTR.tuz}${status}${tutar}`).digest('base64'), ...ek }) })

before(async () => {
  const veri = klasor(), statik = klasor()
  writeFileSync(join(statik, 'index.html'), '<html lang="tr">UYGULAMA'); writeFileSync(join(statik, 'giris.html'), '<head><title>{{baslik}}</title></head><body class="{{sinif}}">{{icerik}}<script>1</script></body>')
  writeFileSync(join(statik, 'yonetim.html'), 'YÖNETİM<script type="module">3</script>'); writeFileSync(join(statik, 'tanitim.html'), '<html><head></head><body>TANITIM</body></html>'); writeFileSync(join(statik, 'onizleme.png'), 'png')
  const paytr = createServer(async (i, y) => { let g = ''; for await (const p of i) g += p; paytrIstegi = new URLSearchParams(g); y.end(JSON.stringify(paytrYanit)) }).listen(0); await once(paytr, 'listening')
  const okuyucu = taklitOkuyucu().listen(0); await once(okuyucu, 'listening')
  const port = (s: { address(): unknown }) => (s.address() as AddressInfo).port
  const s = uygulama({ veri, statik, claude: null, sinir: 20, okuyucu: `http://127.0.0.1:${port(okuyucu)}`, firmaVerisi: 'yok', posta: { acik: true, gonder: async (p) => { kutu.push(p); return true } }, paytr: { ...PAYTR, adres: `http://127.0.0.1:${port(paytr)}` }, site: 'https://ornek.test', ekipEposta: ['ekip@ornek.test'] }).listen(0); await once(s, 'listening')
  taban = `http://127.0.0.1:${port(s)}`; depo = new Depo(veri); uyelik = new Uyelik(depo, new Oturum(depo))
  kapat = () => { s.close(); paytr.close(); okuyucu.close() }
})
after(() => kapat())
beforeEach(() => { ipNo++; kutu = [] })

test('fiyat, KDV, indirim ve aylık pencere', () => {
  assert.deepEqual(tutar('basic', 'ay'), { net: 299000, kdv: 59800, toplam: 358800 }); assert.equal(tutar('basic', 'yil', 50).toplam, 3588000); assert.equal(tutar('basic', 'ay', 50).net, 149500)
  const oca = Date.UTC(2027, 0, 31)
  assert.equal(new Date(ayEkle(oca, 1)).toISOString().slice(0, 10), '2027-02-28'); assert.equal(new Date(ayEkle(oca, 13)).toISOString().slice(0, 10), '2028-02-29')
  assert.equal(new Date(pencere(oca, Date.UTC(2027, 2, 5)).bas).toISOString().slice(0, 10), '2027-02-28')
})
test('PayTR isteği belgedeki sırayla imzalanır, gizli bilgi gönderilmez', () => {
  const f = istekFormu(PAYTR, { oid: 'IO1', ip: '1.2.3.4', eposta: 'a@b.co', toplam: 358800, urun: 'Basic', ad: 'A', adres: 'B', telefon: '1', tamam: 't', hata: 'h' })
  assert.equal(f.get('paytr_token'), createHmac('sha256', PAYTR.anahtar).update(`11.2.3.4IO1a@b.co358800${f.get('user_basket')}10TL1${PAYTR.tuz}`).digest('base64'))
  assert.deepEqual(JSON.parse(Buffer.from(f.get('user_basket')!, 'base64').toString()), [['Basic', '3588.00', 1]])
  assert.ok(![...f.values()].some((v) => v.includes('gizli')))
  assert.equal(paytrAyari({}), null); assert.throws(() => paytrAyari({ PAYTR_TUZ: 'x' })); assert.equal(paytrAyari({ PAYTR_MAGAZA_NO: '1', PAYTR_ANAHTAR: '2', PAYTR_TUZ: '3' })!.test, true)
})
test('kayıt, doğrulama ve giriş', async () => {
  assert.equal((await form('/kayit', { ...KAYIT, eposta: 'a@fan.com', sifre: 'kisa' })).status, 400)
  assert.equal((await form('/kayit', { ...KAYIT, eposta: 'a@fan.com', kosul: '' })).status, 400)
  const hatali = await (await form('/kayit', { ...KAYIT, eposta: 'bozuk' })).text(); assert.ok(!hatali.includes('<A.Ş.>') && !hatali.includes(KAYIT.sifre))
  // Kayıt olan beklemeden girer; doğrulama e-postası ayrıca gider.
  const y = await form('/kayit', { ...KAYIT, eposta: 'A@fan.com' }); assert.equal(y.status, 303); assert.equal(y.headers.get('location'), '/#paket')
  const cerez = y.headers.get('set-cookie')!.split(';')[0], u = uyelik.epostadan('a@fan.com')!
  assert.equal((await api(cerez, '/api/durum')).s, 200); assert.equal(u.dogrulandi, null); assert.ok(kutu.some((p) => p.kime === 'ekip@ornek.test')); assert.equal(uyelik.hesap(u.id)!.ilgi, 'basic')
  // Doğrulanmamış hesap da kullanımdadır: aynı adresle kayıt şifresini değiştirmez.
  const ele = await form('/kayit', { ...KAYIT, eposta: 'a@fan.com', sifre: 'ele-gecirme-denemesi' }); assert.equal(ele.status, 409); assert.equal(ele.headers.get('set-cookie'), null)
  assert.equal((await form('/giris', { kullanici: 'a@fan.com', sifre: 'ele-gecirme-denemesi' })).status, 401); await girisYap('a@fan.com', KAYIT.sifre)
  assert.equal((await form('/kayit', { ...KAYIT, eposta: 'a@fan.com' })).status, 303); assert.equal(uyelik.hesapUyeleri(u.id).length, 1)
  const k = baglanti(/doğrulayın/).searchParams.get('k')!
  assert.equal((await form('/dogrula', { k }, cerez)).headers.get('location'), '/'); assert.ok(uyelik.uye(u.id)!.dogrulandi); assert.equal((await form('/dogrula', { k })).status, 410)
})
test('önceki sürümde beklemede kalan kayıt kendi şifresiyle girer', async () => {
  const u = (await uyelik.kaydet({ ad: 'B', firma: 'Bekleyen', eposta: 'bekleyen@fan.com', telefon: '1', sifre: KAYIT.sifre, surum: 'x', ticari: false, ilgi: null }))!
  assert.equal(neden(uyelik.hesap(u.id)!, uyelik.haklar(u.id), Date.now() + 2 * 3600_000), 'Kayıt oldu, portala hiç girmedi')
  const c = await girisYap('bekleyen@fan.com', KAYIT.sifre); assert.equal((await api(c, '/api/durum')).s, 200); assert.equal(neden(uyelik.hesap(u.id)!, uyelik.haklar(u.id), Date.now() + 2 * 3600_000), '')
})
test('aynı bağlantıdan saatte en çok 10 kayıt yapılır', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await form('/kayit', { ...KAYIT, eposta: `cok${i}@fan.com` })).status, 303)
  assert.equal((await form('/kayit', { ...KAYIT, eposta: 'cok10@fan.com' })).status, 429)
})
test('şifre yenileme bağlantısı bir kez çalışır ve eski oturumu kapatır', async () => {
  const u = await uyeAc('sifre@fan.com')
  await form('/sifremi-unuttum', { eposta: 'sifre@fan.com' }); const k = baglanti(/yenileyin/).searchParams.get('k')!
  assert.equal((await form('/sifre-yenile', { k, sifre: 'yepyeni-sifre' })).status, 200); assert.equal((await form('/sifre-yenile', { k, sifre: 'yepyeni-sifre2' })).status, 410)
  assert.equal((await istek('/api/durum', { cerez: u.cerez })).status, 401); await girisYap('sifre@fan.com', 'yepyeni-sifre')
})
test('denemede bir katalog okunur, ikincisi 402 alır; hatalı dosya haktan düşmez', async () => {
  const { cerez, id } = await uyeAc('katalog@fan.com'), pdf = readFileSync(new URL('../../prototip/ornek/santrifuj-fan-katalogu.pdf', import.meta.url))
  const yukle = (body: Buffer) => istek('/api/katalog', { method: 'POST', body: new Uint8Array(body), cerez, baslik: { 'x-dosya': encodeURIComponent('fan ğ.pdf') } })
  assert.equal((await yukle(Buffer.from('%PDF-bozuk'))).status, 422); assert.equal(uyelik.haklar(id).kullanilan.katalog, 0)
  const { id: kid } = await (await yukle(pdf)).json() as { id: string }
  const baska = await uyeAc('baska@fan.com'); assert.equal((await istek(`/api/katalog/${kid}`, { cerez: baska.cerez })).status, 404)
  let d; do { await new Promise((c) => setTimeout(c, 30)); d = (await api(cerez, `/api/katalog/${kid}`)).v.durum } while (d === 'suruyor')
  const r = await yukle(pdf); assert.equal(r.status, 402); assert.equal((await r.json() as { kod: string }).kod, 'sinir')
  assert.deepEqual(uyelik.olaylar(id).slice(-3).map((o) => o.tur), ['katalog', 'katalog-bitti', 'sinir']); assert.equal(uyelik.olaylar(id).at(-3)!.detay, 'fan ğ.pdf')
})
test('teknik hatayla biten araştırma haktan düşmez, yarıda kalan geri verilir', async () => {
  const { cerez, id } = await uyeAc('arama@fan.com')
  const g = { urunId: 'u1', ulkeler: ['IT'], bilinen: {}, urun: { ad: 'Santrifüj fan', kullanim: '', hs: '8414.59', ozellikler: [] } }
  const { v } = await api(cerez, '/api/arama', g); let a; do { await new Promise((c) => setTimeout(c, 20)); a = (await api(cerez, `/api/arama/${v.isler[0].id}`)).v } while (a.durum === 'suruyor')
  assert.equal(a.durum, 'hata'); assert.equal(uyelik.haklar(id).kullanilan.arastirma, 0)
  uyelik.ayir(id, id, 'arastirma'); assert.throws(() => uyelik.ayir(id, id, 'arastirma'), /hakkınızı kullandınız/); uyelik.yaridaKalanlar(); uyelik.ayir(id, id, 'arastirma').tamam(); uyelik.yaridaKalanlar(); assert.equal(uyelik.haklar(id).kullanilan.arastirma, 1)
})
test('her ülke bir haktır; hak yetmiyorsa hiçbir ülke başlamaz', async () => {
  const { cerez, id } = await uyeAc('ulke@fan.com'), g = { urunId: 'u1', ulkeler: ['IT', 'DE'], bilinen: {}, urun: { ad: 'Santrifüj fan', kullanim: '', hs: '8414.59', ozellikler: [] } }
  const r = await api(cerez, '/api/arama', g); assert.equal(r.s, 402); assert.match(r.v.hata, /2 ülke seçtiniz, 1 araştırma hakkınız kaldı.*tek ülke/); assert.equal(uyelik.haklar(id).kullanilan.arastirma, 0)
  uyelik.paketAc(id, 'x', 'basic', 1); const l = uyelik.ayirCok(id, id, 'arastirma', 3); assert.equal(uyelik.haklar(id).kullanilan.arastirma, 3)
  l[0].tamam(); l[1].birak(); assert.equal(uyelik.haklar(id).kullanilan.arastirma, 2); assert.throws(() => uyelik.ayirCok(id, id, 'arastirma', 9), /en çok 8 ülke/)
})
test('satın alma: tutar sunucuda belirlenir, paket yalnızca imzalı bildirimle bir kez açılır', async () => {
  const { cerez, id } = await uyeAc('odeme@fan.com'), g = { paket: 'basic', donem: 'ay', ...FATURA }
  assert.equal((await api(cerez, '/api/satin-al', g)).s, 503, 'deneme kipi gerçek müşteriye kapalı'); uyelik.hesapYaz(id, () => ({ test: true }))
  assert.equal((await api(cerez, '/api/satin-al', { ...g, satis: false })).s, 400); assert.equal((await api(cerez, '/api/satin-al', { ...g, vergiNo: '12' })).s, 400)
  const { v } = await api(cerez, '/api/satin-al', { ...g, toplam: 1 }), no = v.adres.slice(7)
  assert.equal(paytrIstegi!.get('payment_amount'), '358800'); assert.equal(paytrIstegi!.get('merchant_oid'), no); assert.match(no, /^[A-Za-z0-9]+$/); assert.equal(paytrIstegi!.get('user_ip'), `10.0.0.${ipNo}`)
  const s = await istek(v.adres, { cerez }); assert.match(await s.text(), /paytr\.com\/odeme\/guvenli\/abc123/); assert.match(s.headers.get('content-security-policy')!, /frame-src https:\/\/www\.paytr\.com/)
  assert.equal((await istek(v.adres, { cerez: (await uyeAc('goz@fan.com')).cerez })).status, 404)
  assert.equal((await bildir(no, 'success', '358800', { hash: 'sahte' })).status, 400); assert.equal(uyelik.haklar(id).paket, 'deneme')
  assert.equal(await (await bildir(no, 'failed', '358800', { failed_reason_msg: 'Limit yetersiz' })).text(), 'OK'); assert.match(await (await istek(`${v.adres}/sonuc`, { cerez })).text(), /Limit yetersiz/)
  for (let i = 0; i < 2; i++) assert.equal(await (await bildir(no, 'success', '358800')).text(), 'OK')
  const h = uyelik.haklar(id); assert.equal(h.paket, 'basic'); assert.ok(h.bitis! - Date.now() < 32 * GUN, 'iki bildirim süreyi iki kez uzatmaz')
  assert.equal(kutu.filter((p) => p.konu === 'Ödemeniz alındı').length, 1)
  assert.equal(depo.oku<any>(`odeme/${no}.json`, null).onay, METINLER.satis.surum)
  const iki = (await api(cerez, '/api/satin-al', g)).v.adres.slice(7); await bildir(iki, 'success', '100'); assert.equal(depo.oku<any>(`odeme/${iki}.json`, null).durum, 'incele')
})
test('üst pakete geçişte kalan süre eklenir, alt pakete inilmez', async () => {
  const { id } = await uyeAc('gecis@fan.com')
  uyelik.paketAc(id, 'x', 'basic', 12); uyelik.paketAc(id, 'x', 'plus', 1)
  const gun = (uyelik.hesap(id)!.bitis! - Date.now()) / GUN; assert.ok(gun > 180 && gun < 195, String(gun)); assert.ok(uyelik.plusVar(id)); assert.ok(!uyelik.alinabilir(id, 'basic'))
  uyelik.hesapYaz(id, () => ({ bitis: Date.now() - 1 })); assert.ok(!uyelik.plusVar(id)); assert.ok(uyelik.alinabilir(id, 'basic'))
})
test('Plus analizleri yalnızca Plus ve Premium’da açılır', async () => {
  const { cerez, id } = await uyeAc('analiz@fan.com')
  for (const yol of ['/api/pazar?hs=8414.59', '/api/segment?ulke=IT']) assert.deepEqual([(await api(cerez, yol)).s, (await api(cerez, yol)).v.kod], [402, 'paket'])
  uyelik.paketAc(id, 'x', 'basic', 1); assert.equal((await api(cerez, '/api/pazar?hs=1')).s, 402); assert.match(await (await istek('/', { cerez })).text(), /data-plus="yok"/)
  uyelik.paketAc(id, 'x', 'plus', 1); assert.equal((await api(cerez, '/api/pazar?hs=1')).s, 503, 'veri kurulu değil ama paket açık')
})
test('ekip üyeleri aynı veriyi görür, yalnızca gören değiştiremez, başkasınınki kapalıdır', async () => {
  const { cerez, id } = await uyeAc('sahip@fan.com')
  assert.equal((await api(cerez, '/api/ekip', { islem: 'davet', eposta: 'b@fan.com', yetki: 'gorur' })).s, 402); uyelik.paketAc(id, 'x', 'plus', 1)
  const { v } = await api(cerez, '/api/ekip', { islem: 'davet', eposta: 'b@fan.com', yetki: 'gorur' }), k = new URL(v.baglanti).searchParams.get('k')!
  assert.equal((await form('/davet', { k, ad: 'Bedia', sifre: 'ikinci-sifre', kosul: '1' })).status, 200); assert.equal((await form('/davet', { k, ad: 'C', sifre: 'ikinci-sifre', kosul: '1' })).status, 410)
  const b = await girisYap('b@fan.com', 'ikinci-sifre'), put = (c: string, v: object, surum = '') => istek('/api/durum', { method: 'PUT', body: JSON.stringify(v), cerez: c, baslik: surum ? { 'x-surum': surum } : {} })
  assert.equal((await put(cerez, { urunler: [{ id: 'p', ad: 'Fan', tanim: {} }] })).status, 200); const g = (await api(b, '/api/durum')).v; assert.equal(g.durum.urunler[0].ad, 'Fan'); assert.deepEqual(Object.keys((await api(b, `/api/durum?surum=${g.surum}`)).v), ['surum'])
  assert.equal((await put(b, {})).status, 403); assert.equal((await api(b, '/api/satin-al', {})).s, 403); assert.equal((await api(b, '/api/ekip', { islem: 'cikar', id })).s, 403)
  const bid = uyelik.epostadan('b@fan.com')!.id; await api(cerez, '/api/ekip', { islem: 'yetki', id: bid, yetki: 'duzenler' })
  assert.equal((await put(b, { urunler: [] }, g.surum)).status, 200); const cakisan = await put(cerez, {}, g.surum); assert.equal(cakisan.status, 409); assert.deepEqual((await cakisan.json() as any).durum, { urunler: [] })
  const yabanci = await uyeAc('yabanci@fan.com'); assert.equal((await api(yabanci.cerez, '/api/durum')).v.durum, null); assert.equal((await api(yabanci.cerez, '/api/ekip', { islem: 'cikar', id: bid })).s, 404)
  await api(cerez, '/api/ekip', { islem: 'cikar', id: bid }); assert.equal((await api(b, '/api/durum')).s, 401)
})
test('yönetim paneli yalnızca ekibe açıktır, yetkiler ayrıdır', async () => {
  const { cerez, id } = await uyeAc('panel@fan.com')
  assert.equal((await api(cerez, '/api/yonetim')).s, 403); assert.equal((await istek('/api/yonetim')).status, 401); assert.equal((await istek('/yonetim', { cerez })).headers.get('location'), '/')
  const y = await girisYap('ayca', await uyelik.calisanEkle('ayca', 'Ayça', 'yonetici')); assert.match(await (await istek('/yonetim', { cerez: y })).text(), /YÖNETİM/)
  const { v } = await api(y, '/api/yonetim/ekip', { islem: 'ekle', id: 'elif', ad: 'Elif', rol: 'ekip' }), e = await girisYap('elif', v.sifre)
  assert.equal((await api(e, '/api/yonetim')).v.musteriler.find((m: any) => m.id === id).firma, KAYIT.firma)
  for (const [yol, g] of [[`/api/yonetim/musteri/${id}`, { islem: 'sil' }], ['/api/yonetim/ekip', { islem: 'sil', id: 'ayca' }], ['/api/yonetim/sinir', { paket: 'basic', katalog: 1, arastirma: 1, kisi: 1 }]] as const) assert.equal((await api(e, yol, g)).s, 403)
  assert.equal((await api(e, `/api/yonetim/musteri/${id}`, { islem: 'not', metin: 'Arandı' })).s, 200); assert.equal((await api(e, `/api/yonetim/musteri/${id}`, { islem: 'paket', paket: 'premium', ay: 3 })).s, 200)
  const d = (await api(e, `/api/yonetim/musteri/${id}`)).v; assert.equal(d.notlar[0].metin, 'Arandı'); assert.equal(d.paket, 'premium'); assert.equal(d.adlar.elif, 'Elif')
  assert.equal((await api(y, '/api/yonetim/ekip', { islem: 'ekle', id: 'ayca', ad: 'x' })).s, 409); assert.equal((await api(y, `/api/yonetim/musteri/${id}`, { islem: 'sil' })).s, 200)
  assert.equal(uyelik.hesap(id), null); assert.equal((await api(cerez, '/api/durum')).s, 401)
  await assert.rejects(uyelik.calisanEkle((await uyeAc('q@fan.com')).id, 'x', 'ekip'))
})
test('ilgilenme nedeni gelişmeyle gelir, ekip işlem yapınca düşer', async () => {
  const { id } = await uyeAc('neden@fan.com'), n = (simdi = Date.now()) => neden(uyelik.hesap(id)!, uyelik.haklar(id), simdi)
  assert.equal(n(), ''); assert.equal(n(Date.now() + 2 * GUN), 'Katalog yüklemedi')
  uyelik.paketAc(id, 'sistem', 'premium', 1); uyelik.olay(id, id, 'odeme-tamam', ''); assert.match(n(), /Premium satın aldı/)
  await new Promise((c) => setTimeout(c, 5)); uyelik.hesapYaz(id, (h) => ({ takip: { ...h.takip, asama: 'Görüşüldü', sonIslem: Date.now() } })); assert.equal(n(), '')
  uyelik.hesapYaz(id, (h) => ({ takip: { ...h.takip, hatirlat: '2020-01-01' } })); assert.equal(n(), 'Bugün aranacak')
})
test('süre hatırlatması bir kez gider, 2 yıllık hareketler silinir', async () => {
  const { id } = await uyeAc('sure@fan.com'); uyelik.paketAc(id, 'x', 'basic', 1); uyelik.hesapYaz(id, () => ({ bitis: Date.now() + 3 * GUN })); kutu = []
  const posta = { acik: true, gonder: async (p: Posta) => { kutu.push(p); return true } }
  hatirlat(uyelik, posta, 's'); hatirlat(uyelik, posta, 's'); assert.equal(kutu.filter((p) => p.kime === 'sure@fan.com').length, 1)
  hatirlat(uyelik, posta, 's', Date.now() + 4 * GUN); assert.equal(kutu.filter((p) => p.kime === 'sure@fan.com').length, 2)
  uyelik.eskileriSil(Date.now() + 800 * GUN); assert.equal(uyelik.olaylar(id).length, 0)
})
test('sözleşmeler girişsiz açılır, satılmayan paket alınamaz', async () => {
  for (const ad of Object.keys(METINLER)) { const y = await istek(`/sozlesme/${ad}`); assert.equal(y.status, 200); assert.ok((await y.text()).length > 500, ad) }
  assert.equal(PAKETLER.deneme.satista, false); assert.equal((await istek('/kayit?paket=constructor')).status, 200)
})
test('paket seçerek kayıt olan, ödeyene ya da denemeyi başlatana kadar iş başlatamaz', async () => {
  const ac = async (eposta: string, paket: string) => { const y = await form('/kayit', { ...KAYIT, eposta, paket }); return { cerez: y.headers.get('set-cookie')!.split(';')[0], id: uyelik.epostadan(eposta)!.id } }
  const ara = { urunId: 'u1', ulkeler: ['IT'], bilinen: {}, urun: { ad: 'Fan', kullanim: '', hs: '8414.59', ozellikler: [] } }
  const a = await ac('bekle@fan.com', 'plus'); assert.match(await (await istek('/', { cerez: a.cerez })).text(), /data-odeme="bekliyor"/); assert.equal((await api(a.cerez, '/api/hesap')).v.bekleyen, 'plus')
  const r = await api(a.cerez, '/api/arama', ara); assert.deepEqual([r.s, r.v.kod], [402, 'paket']); assert.throws(() => uyelik.ayir(a.id, a.id, 'katalog'), /ödemesi tamamlanmadı/)
  assert.equal(neden(uyelik.hesap(a.id)!, uyelik.haklar(a.id), Date.now() + 2 * 3600_000), 'Plus seçti, ödeme yapmadı')
  assert.equal((await api(a.cerez, '/api/deneme', {})).s, 200); assert.equal(uyelik.bekleyen(a.id), null); uyelik.ayir(a.id, a.id, 'katalog').birak()
  const b = await ac('premium@fan.com', 'premium'); uyelik.hesapYaz(b.id, () => ({ test: true }))
  const o = await api(b.cerez, '/api/satin-al', { paket: 'premium', donem: 'yil', ...FATURA }); assert.equal(o.s, 200); const no = o.v.adres.slice(7), k = depo.oku<any>(`odeme/${no}.json`, null)
  assert.equal(k.toplam, 5400000); assert.equal(k.donem, 'ay', 'Premium yalnızca aylık satılır')
  await bildir(no, 'success', '5400000'); assert.equal(uyelik.haklar(b.id).paket, 'premium'); assert.equal(uyelik.bekleyen(b.id), null); assert.doesNotMatch(await (await istek('/', { cerez: b.cerez })).text(), /data-odeme/)
  assert.ok(kutu.some((p) => /PREMIUM SATILDI/.test(p.konu)))
})
test('Google ölçümü yalnızca açılınca ve izin verilince, gerçek kayıt ve satışta çalışır', async () => {
  const y = await girisYap('olcen', await uyelik.calisanEkle('olcen', 'Ö', 'yonetici')), e = await girisYap('olcen2', await uyelik.calisanEkle('olcen2', 'Ö', 'ekip')), ayar = (g: object, c = y) => api(c, '/api/yonetim/ayar', g)
  const kod = (k: string) => `<script>gtag('event','conversion',{'send_to':'AW-123456789/${k}','transaction_id':''});</script>`, kabul = '; cerez=kabul'
  const oku = async (yol: string, cerez = '') => { const r = await istek(yol, { cerez }); return { s: r.status, yer: r.headers.get('location'), csp: r.headers.get('content-security-policy') ?? '', m: await r.text() } }
  assert.equal((await ayar({ islem: 'olcum', kayit: kod('Kayit1'), satis: kod('Satis1') }, e)).s, 403); assert.equal((await ayar({ islem: 'olcum', kayit: 'x', satis: kod('Satis1') })).s, 400); assert.equal((await ayar({ islem: 'olcum', kayit: kod('Ayni1'), satis: kod('Ayni1') })).s, 400)
  assert.equal((await ayar({ islem: 'olcum', kayit: kod('Kayit1'), satis: kod('Satis1') })).s, 200)
  assert.doesNotMatch((await oku('/', 'cerez=kabul')).m, /googletagmanager|cerez-bant/, 'onaylanıp açılmadan hiçbir şey değişmez')
  assert.equal((await ayar({ islem: 'olcum-ac', acik: true })).s, 409, 'metin onaylanmadan açılmaz'); assert.doesNotMatch((await oku('/cerez')).m, /_gcl_/); OLCUM_ONAYI.aktarim = 'Dayanak.'; await ayar({ islem: 'olcum-ac', acik: true })
  const ilk = await oku('/?gclid=abc'); assert.match(ilk.m, /cerez-bant/); assert.match(ilk.m, /value="\/\?gclid=abc"/); assert.doesNotMatch(ilk.m + ilk.csp, /googletagmanager/)
  assert.doesNotMatch((await oku('/', 'cerez=red')).m, /googletagmanager|class="cerez-bant"/)
  const acik = await oku('/', 'cerez=kabul'); assert.match(acik.m, /gtag\/js\?id=AW-123456789/); assert.match(acik.m, /ad_personalization:'denied'/); assert.match(acik.csp, /script-src 'nonce-/); assert.ok(acik.m.includes(`nonce="${acik.csp.match(/'nonce-([^']+)'/)![1]}"`))
  for (const yol of ['/kayit', '/giris', '/sifre-yenile?k=gizli', '/cerez']) assert.doesNotMatch((await oku(yol, 'cerez=kabul')).m, /googletagmanager/, yol)
  const sec = await form('/cerez', { izin: 'kabul', don: '/?gclid=abc' }); assert.equal(sec.headers.get('location'), '/?gclid=abc'); assert.match(sec.headers.get('set-cookie')!, /cerez=kabul/)
  for (const don of ['//kotu.co', 'https://kotu.co', '/\\kotu.co']) assert.equal((await form('/cerez', { izin: 'red', don })).headers.get('location'), '/')
  assert.match((await form('/cerez', { izin: 'red' }, '_gcl_aw=1; cerez=kabul')).headers.getSetCookie().join(), /_gcl_aw=; Path=\/; Domain=[^;]+; Max-Age=0/)
  // Deneme kaydı
  const k = await form('/kayit', { ...KAYIT, paket: '', eposta: 'reklam@fan.com' }), c = k.headers.get('set-cookie')!.split(';')[0], id = uyelik.epostadan('reklam@fan.com')!.id; assert.equal(k.headers.get('location'), '/hosgeldiniz')
  const h = await oku('/hosgeldiniz', c + kabul); assert.match(h.m, /AW-123456789\/Kayit1/); assert.doesNotMatch(h.m, /reklam@fan|Ali Veli/); assert.doesNotMatch((await oku('/hosgeldiniz', c)).m, /googletagmanager/)
  // Ödeme: onaylanmadan ve deneme ödemesinde teşekkür sayfası açılmaz
  uyelik.hesapYaz(id, () => ({ test: true })); assert.doesNotMatch((await oku('/hosgeldiniz', c + kabul)).m, /googletagmanager/)
  const no = (await api(c, '/api/satin-al', { paket: 'basic', donem: 'ay', ...FATURA })).v.adres.slice(7); assert.equal((await oku(`/tesekkurler?no=${no}`, c + kabul)).yer, '/')
  await bildir(no, 'success', '358800'); assert.equal((await oku(`/tesekkurler?no=${no}`, c + kabul)).yer, '/'); assert.match((await oku(`/odeme/${no}/sonuc`, c + kabul)).m, /Ödemeniz alındı/)
  uyelik.hesapYaz(id, () => ({ test: false })); depo.yaz(`odeme/${no}.json`, { ...depo.oku<any>(`odeme/${no}.json`, null), test: false })
  assert.equal((await oku(`/odeme/${no}/sonuc`, c)).yer, `/tesekkurler?no=${no}`); const t = await oku(`/tesekkurler?no=${no}`, c + kabul)
  assert.match(t.m, /AW-123456789\/Satis1/); assert.match(t.m, /"value":2990,"currency":"TRY"/); assert.ok(t.m.includes(no)); assert.doesNotMatch(t.m, /reklam@fan/)
  assert.equal((await oku(`/tesekkurler?no=${no}`, (await uyeAc('baska@fan.com')).cerez + kabul)).yer, '/')
  assert.match((await oku('/cerez')).m, /_gcl_au[\s\S]*Dayanak\./); await ayar({ islem: 'olcum-ac', acik: false }); assert.doesNotMatch((await oku('/', 'cerez=kabul')).m, /googletagmanager/)
})
test('gönderilemeyen e-posta saklanır, ayar düzelince gider', async () => {
  const depo = new Depo(klasor()), uyelik = new Uyelik(depo, new Oturum(depo)), giden: Posta[] = [], bekle = () => new Promise((c) => setTimeout(c, 5))
  const p = { acik: false, hata: '', tekil: false, bozuk: '', gonder: async (x: Posta) => { p.tekil = x.kime === 'yok@fan.com'; p.hata = p.bozuk || (p.tekil ? 'Alıcı yok' : ''); if (!p.hata) giden.push(x); return !p.hata } }
  const kaydet = (eposta: string) => uyelik.kaydet({ ad: 'A', firma: 'F', eposta, telefon: '1', sifre: KAYIT.sifre, surum: 'x', ticari: false, ilgi: null }) as Promise<NonNullable<Awaited<ReturnType<Uyelik['kaydet']>>>>
  const a = await kaydet('a@fan.com'), g = new Giden(depo, uyelik, p, 'https://ornek.test'); g.eksikler(); g.eksikler(); await bekle()
  assert.equal(g.ozet().bekleyen, 1, 'ayar yokken kayıt olan da bir kez alır'); assert.equal(g.ozet().hata, null)
  assert.doesNotMatch(JSON.stringify(depo.oku('giden.json', {})), /dogrula\?k=/, 'gizli bağlantı diske yazılmaz')
  p.acik = true; p.bozuk = 'Şifre kabul edilmedi.'; g.yenidenDene(); await bekle(); assert.equal(g.ozet().hata!.neden, 'Şifre kabul edilmedi.'); assert.equal(g.ozet().bekleyen, 1)
  await g.gonder({ kime: 'yok@fan.com', konu: 'k', metin: 'm' }); await g.gonder({ kime: 'ekip@ornek.test', konu: 'k', metin: 'm', hesap: a.hesap }); await bekle(); assert.equal(g.ozet().bekleyen, 3)
  p.bozuk = ''; g.yenidenDene(); await bekle()
  assert.deepEqual(giden.map((x) => x.kime), ['a@fan.com', 'ekip@ornek.test']); assert.match(giden[0].metin, /dogrula\?k=/); assert.ok(uyelik.belirtec('dogrula', new URL(giden[0].metin.match(/https:\S+/)![0]).searchParams.get('k')!))
  assert.deepEqual(g.ozet().gitmeyen, [{ kime: 'yok@fan.com', neden: 'Alıcı yok' }]); assert.equal(g.ozet().hata, null); assert.equal(uyelik.olaylar(a.hesap).at(-1)!.tur, 'eposta')
  p.acik = false; const b = await kaydet('b@fan.com'); g.uyeye(b, 'hosgeldin'); uyelik.hesapSil(b.hesap); await bekle(); await g.calis(); assert.equal(g.ozet().bekleyen, 1, 'silinen müşterinin e-postası da silinir')
})
test('portal doğrulamayı hatırlatır, girişi engellemez', async () => {
  const y = await form('/kayit', { ...KAYIT, paket: '', eposta: 'hatirla@fan.com' }), c = y.headers.get('set-cookie')!.split(';')[0]
  assert.equal(kutu.filter((p) => p.kime === 'hatirla@fan.com' && /Hoş geldiniz/.test(p.konu)).length, 1); assert.match(await (await istek('/hosgeldiniz', { cerez: c })).text(), /doğrulama bağlantısı gönderdik/)
  assert.match(await (await istek('/', { cerez: c })).text(), /data-dogrula="hatirla@fan.com"/); assert.equal((await api(c, '/api/dogrulama', {})).s, 200)
  await form('/dogrula', { k: baglanti(/^E-postanızı doğrulayın/).searchParams.get('k')! }, c); assert.doesNotMatch(await (await istek('/', { cerez: c })).text(), /data-dogrula/)
  assert.equal((await api(c, '/api/dogrulama', {})).v.dogrulandi, true)
})
test('PayTR ve e-posta ayarı panelden girilir, gizli değerler geri dönmez', async () => {
  const y = await girisYap('patron', await uyelik.calisanEkle('patron', 'Patron', 'yonetici')), e = await girisYap('ekipten', await uyelik.calisanEkle('ekipten', 'Ekip', 'ekip'))
  const yeni = { islem: 'paytr', no: '99', anahtar: 'YENI-ANAHTAR', tuz: 'YENI-TUZ' }
  assert.equal((await api(e, '/api/yonetim/ayar', yeni)).s, 403); assert.equal((await api(e, '/api/yonetim')).v.ayar, undefined)
  assert.equal((await api(y, '/api/yonetim/ayar', { ...yeni, tuz: '' })).s, 400); assert.equal((await api(y, '/api/yonetim/ayar', { ...yeni, no: 'x' })).s, 400)
  assert.deepEqual((await api(y, '/api/yonetim/ayar', yeni)).v, { sorun: '' }); assert.equal(paytrIstegi!.get('merchant_id'), '99'); assert.equal(paytrIstegi!.get('test_mode'), '1')
  const onceki = paytrYanit; paytrYanit = { status: 'failed', reason: 'merchant_id gecersiz' }; assert.match((await api(y, '/api/yonetim/ayar', yeni)).v.sorun, /merchant_id gecersiz/); paytrYanit = onceki
  const { v } = await api(y, '/api/yonetim'); assert.equal(v.kurulum.odeme, 'deneme'); assert.equal(v.ayar.paytr.kayitli, true); assert.doesNotMatch(JSON.stringify(v), /YENI-/); assert.match(v.ayar.bildirim, /\/paytr\/bildirim$/)
  assert.equal((await api(e, '/api/yonetim/ayar', { islem: 'paytr-kip', canli: true })).s, 403)
  await api(y, '/api/yonetim/ayar', { islem: 'paytr-kip', canli: true }); assert.equal((await api(y, '/api/yonetim')).v.kurulum.odeme, 'canli')
  await api(y, '/api/yonetim/ayar', yeni); assert.equal((await api(y, '/api/yonetim')).v.kurulum.odeme, 'deneme') // yeni bilgi denemeden başlar
  const smtp = { islem: 'posta', sunucu: '127.0.0.1', port: 1, kullanici: 'info@a.co', sifre: 'POSTA-SIFRE', gonderen: 'info@a.co', yerel: false }
  assert.ok((await api(y, '/api/yonetim/ayar', smtp)).v.sorun); assert.equal((await api(y, '/api/yonetim/ayar', { ...smtp, sifre: '' })).s, 200)
  assert.equal((await api(y, '/api/yonetim/ayar', { ...smtp, sifre: '', sunucu: 'baska.co' })).s, 400) // kayıtlı şifre başka sunucuya gitmez
  const son = (await api(e, '/api/yonetim')).v; assert.doesNotMatch(JSON.stringify(son) + JSON.stringify((await api(y, '/api/yonetim')).v), /POSTA-SIFRE/); assert.match(son.kurulum.posta.hata.neden, /Sunucuya bağlanılamadı/)
  assert.equal((await api(e, '/api/yonetim/ayar', { islem: 'posta-gonder' })).s, 403); assert.equal((await api(y, '/api/yonetim/ayar', { islem: 'posta-gonder' })).s, 200)
  const a = new Ayarlar(depo, null, { acik: false, gonder: async () => false }); assert.equal(a.paytr?.no, '99'); assert.equal(a.paytr?.test, true); assert.equal(a.posta.acik, true)
})
