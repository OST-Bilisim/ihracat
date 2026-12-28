// Ücretsiz firma araştırması. Adaylar açık firma rehberinden (Overture Maps) seçilir, her birinin kendi sitesi o anda
// açılır ve ürünün o dildeki karşılığı aranır. Sitesi açılmayan firma yazılmaz; metinler siteden alınır, tahmin edilmez.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setImmediate as soluk } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'
import { aramaTuru, type Grup } from './bilgi.ts'
import type { AramaIstegi, Ilerleme } from './claude.ts'
import { genelKutu, kisisel, type Firma } from './dogrula.ts'
import { getir as webGetir, yasaklar, type Getir } from './getir.ts'
import { Bildirim } from './hata.ts'
import { duz, terimler, type Terimler } from './terim.ts'

const HEDEF = 12, EN_COK_SITE = 90, SURE = 150_000, ESZAMANLI = 8

// Rehberdeki faaliyet grupları (firma-verisi/hazirla.py): karnede görünen adı ve sitesinde rolü yazmıyorsa varsayılan alıcı türü
export const GRUPLAR: Record<string, [string, Firma['tur']]> = {
  i: ['iklimlendirme', 'Proje firması'], p: ['tesisat', 'Proje firması'], h: ['hidrolik ve boru', 'Türü belirsiz'], s: ['su arıtma ve sulama', 'Proje firması'], e: ['elektrik ve enerji', 'Türü belirsiz'], o: ['otomasyon ve ölçüm', 'Türü belirsiz'],
  m: ['sanayi ekipmanı', 'Türü belirsiz'], d: ['toptan ticaret ve dağıtım', 'Türü belirsiz'], f: ['metal işleme', 'Türü belirsiz'], k: ['plastik', 'Türü belirsiz'], g: ['gıda ve endüstriyel mutfak', 'Türü belirsiz'], a: ['ambalaj', 'Türü belirsiz'],
  c: ['kimya, ilaç ve enerji', 'Türü belirsiz'], t: ['tarım ekipmanı', 'Türü belirsiz'], l: ['lojistik ve taşıma', 'Türü belirsiz'], y: ['yapı', 'Proje firması'], n: ['mühendislik', 'Proje firması'], r: ['mobilya ve ofis', 'Türü belirsiz'], x: ['hırdavat ve yapı market', 'Perakendeci'],
  q: ['oto yedek parça ve güvenlik ekipmanı', 'Türü belirsiz'], z: ['diğer', 'Türü belirsiz'],
}
/** Ürün grubunu alması beklenen faaliyet grupları (ağırlığıyla) ve firma adında aranan sektör kökleri */
export const ILGI: Record<Grup, [string, string]> = {
  iklim: ['i5 d2 n1 p1', 'klima|clima|климат|iqlim|hvac|ventil|вентил|wentyl|luft|aeraul|termo|thermo|термо|kalte|frig|kondision|konditsion|cooling|heiz'],
  filtre: ['i3 s2 d2 m1', 'filt|фильтр|ventil|wentyl|вентил|luft|aeraul|clean|absaug|odpyl'],
  isitma: ['i4 p4 d2 y1', 'termo|thermo|термо|heiz|warme|grzew|kotl|котел|отоп|calda|riscald|incalz|sanitar|сантех|santex|santech|istilik|issiq|boiler|heat'],
  pompa: ['s4 h4 p2 d2 m1', 'pomp|pump|насос|nasos|wasser|water|acqu|idro|hydr|hidr|wod|irrig|su$|suv|вод'],
  vana: ['h5 s2 p2 d2 m1', 'valv|armatur|арматур|zawor|robinet|raccord|fitting|idraul|hydraul|hidraul|instal|sanitar|сантех|santex|santech|pipe|tub|rohr|rury|труб|flang|flansch'],
  hava: ['m3 d2 f1 q1', 'kompres|compres|компресс|sprezar|pneum|druckluft|aria compressa|air'],
  soguk: ['i4 g2 d1 l1', 'frig|refriger|kalte|kuhl|chlod|холод|soyu|sovut|cold|cooling'],
  metal: ['f4 m3 d1', 'metal|macchin|maschin|maszyn|masin|machin|станк|stanok|tool|utensil|werkzeug|narzedz|instrument|инструмент|carpenter|stal|steel|acciai|blech|lamier'],
  plastik: ['k5 a1 m1', 'plast|пласт|kunststoff|polim|polym|tworzyw|mold|stamp|gomma|rubber'],
  proses: ['c4 g2 m2 n1', 'chem|chim|хим|pharm|farm|mix|process|proces|food|alimen|cement|mineral|impiant|anlagen'],
  gida: ['g5 i1', 'gastro|horeca|ristor|kuche|kitchen|cater|restaur|hotel|bakery|backer|piekarn|panific|food|cucin|mutfak|metbex|oshxona'],
  ambalaj: ['a5 g3 c2 d1', 'pack|verpack|pakow|opakow|imball|ambalaj|упаков|qablas|qadoq|bottl|label|etich|etykiet'],
  tasima: ['l4 m2 d1', 'carrell|stapler|widlow|wozk|lift|crane|kran|кран|gru$|gru |forder|przenos|convey|logist|magazzin|warehouse|lager|stivuit|nastri'],
  elektrik: ['e5 o3 d1 n1', 'elek|elet|elec|электр|energ|энерг|solar|light|luce|licht|swiat|kabel|cavi|cabl|кабел|power|led|foto|photo'],
  aktarma: ['m4 d2 o1', 'cuscinet|lager|lozysk|rulment|подшип|bearing|trasmiss|antrieb|naped|power transmission|getriebe|riduttor|redukt|reduct|industr|technic|tecnic|motor'],
  yapi: ['y5 d1 n1', 'edil|bau|budow|constru|строй|insaat|tikinti|qurilish|build|dach|roof|isol|izol|damm|porte|tur|drzwi|usi|двер|qapi|eshik|panel'],
  boru: ['h5 p3 s3 d2 y1', 'tub|rohr|rur|pipe|труб|boru|quvur|teav|tevi|raccord|fitting|idraul|hydraul|hidraul|instal|sanitar|сантех|santex|siderur|stahl|steel|stal|metal|металл|irrig'],
  baglanti: ['f3 x3 d2 m1', 'viter|bullon|schraub|srub|surub|fasten|fissag|befestig|метиз|крепеж|ferrament|bolt|normali'],
  tarim: ['t5 s1', 'agr|агро|land|roln|irrig|garden|farm|tractor|trattor|kend|fermer|sera|greenhouse'],
  olcum: ['o5 s2 e1 m1', 'autom|автомат|strument|instrument|mess|pomiar|masur|control|контрол|sensor|misur|labor|kip|кип|meter|metr'],
  mobilya: ['r5 n1', 'mobil|mebel|meble|мебел|arred|mobel|einricht|furnitur|office|ufficio|buro|biur|birou|interior'],
}
const ILGILI: Record<string, RegExp> = Object.fromEntries(Object.entries(ILGI).map(([g, [, k]]) => [g, new RegExp(k)]))
const TICARET = /distrib|handel|commerc|trad(e|ing)|import|export|hurt|ingrosso|wholesale|grosshandel|angro|supply|vertrieb|forniture|торг|снаб|дистриб|ticaret|savdo/

interface Aday { ad: string; sehir: string; site: string; grup: string; puan: number; adinda: boolean }
export const alanAdi = (u: string) => new URL(u).hostname.replace(/^www\./, '')
/** Aynı puandakiler arasında sıra sabit ama rastgele görünümlüdür; hep aynı harfle başlayan firmalar gelmez. */
function karma(m: string) { let h = 2166136261; for (let i = 0; i < m.length; i++) h = Math.imul(h ^ m.charCodeAt(i), 16777619); return h >>> 0 }

async function adaylar(klasor: string, ulke: string, grup: Grup, t: Terimler, atla: Set<string>): Promise<Aday[]> {
  const agirlik = Object.fromEntries(ILGI[grup][0].split(' ').map((x) => [x[0], Number(x.slice(1))]))
  const satirlar = gunzipSync(readFileSync(join(klasor, `${ulke}.tsv.gz`))).toString('utf8').split('\n')
  const liste: Aday[] = []
  for (let i = 0; i < satirlar.length; i++) {
    if (i % 4000 === 0) await soluk() // büyük ülkede site diğer isteklere yanıt vermeyi sürdürür
    const [g, ad, sehir, site] = satirlar[i].split('\t')
    if (!site || atla.has(alanAdi(site))) continue
    const m = duz(ad)
    t.asil.lastIndex = 0
    let puan = agirlik[g] ?? 0
    const adinda = t.asil.test(m)
    if (adinda) puan += 6
    else if (t.yakin && ((t.yakin.lastIndex = 0), t.yakin.test(m))) puan += 5
    if (ILGILI[grup].test(m)) puan += 4
    if (puan < 1) continue
    if (TICARET.test(m)) puan += 2
    liste.push({ ad, sehir, site, grup: g, puan, adinda })
  }
  // Zayıf ilgili firmalara yalnızca rehberde o ülkeden az firma varsa bakılır.
  const guclu = liste.filter((a) => a.puan >= 4), secilen = guclu.length < 40 ? liste : guclu
  secilen.sort((a, b) => b.puan - a.puan || karma(a.site) - karma(b.site))
  // Adında ürün geçenlerin çoğu üretici, geçmeyenlerin çoğu satıcı ya da uygulayıcıdır; sırayla birer birer bakılır.
  const adinda = secilen.filter((a) => a.adinda).slice(0, EN_COK_SITE), diger = secilen.filter((a) => !a.adinda).slice(0, EN_COK_SITE)
  return Array.from({ length: Math.max(adinda.length, diger.length) }, (_, i) => [diger[i], adinda[i]]).flat().filter(Boolean)
}

const VARLIK: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', rsquo: '’', laquo: '«', raquo: '»', oacute: 'ó' }
const coz = (m: string) => m.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (_, v: string) => {
  if (v[0] !== '#') return VARLIK[v] ?? ' '
  const n = /^#x/i.test(v) ? parseInt(v.slice(2), 16) : Number(v.slice(1))
  return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' '
})
/** Açılış ve kapanış arasını doğrusal sürede atar; bozuk HTML'de takılmaz. */
function at(html: string, ac: string, kapa: string) {
  const k = html.toLowerCase(), cikti: string[] = []; let i = 0
  if (k.length !== html.length) return html
  for (;;) {
    const a = k.indexOf(ac, i); if (a < 0) { cikti.push(html.slice(i)); break }
    cikti.push(html.slice(i, a), ' ')
    const b = k.indexOf(kapa, a); if (b < 0) break
    i = b + kapa.length
  }
  return cikti.join('')
}
const yazisi = (h: string) => coz(h.replace(/<[^<>]{0,5000}>/g, ' ')).replace(/\s+/g, ' ').trim()
interface Okunan { url: string; metin: string; duz: string; baslik: string; tanitim: string; baglar: { url: string; ad: string }[]; eposta: string[]; tel: string[] }
export function sayfaOku(url: string, html: string): Okunan {
  let h = html
  for (const [a, b] of [['<!--', '-->'], ['<script', '</script>'], ['<style', '</style>'], ['<svg', '</svg>'], ['<noscript', '</noscript>']]) h = at(h, a, b)
  const baslik = yazisi(/<title[^>]{0,200}>([^<]{0,400})/i.exec(h)?.[1] ?? '')
  const meta = (h.match(/<meta\b[^<>]{0,3000}>/gi) ?? []).find((m) => /name\s*=\s*["']?description/i.test(m))
  const tanitim = coz(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(meta ?? '')?.slice(1).find(Boolean) ?? '').replace(/\s+/g, ' ').trim()
  const baglar: Okunan['baglar'] = [], eposta: string[] = [], tel: string[] = [], ev = alanAdi(url)
  for (const m of h.matchAll(/<a\b([^<>]{0,2000})>/gi)) {
    const yer = coz(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1])?.slice(1).find(Boolean) ?? '').trim()
    if (/^mailto:/i.test(yer)) { eposta.push(yer.slice(7).split('?')[0]); continue }
    if (/^tel:/i.test(yer)) { tel.push(yer.slice(4)); continue }
    const u = URL.parse(yer, url)
    if (!u || !/^https?:$/.test(u.protocol) || u.hostname.replace(/^www\./, '') !== ev || /\.(pdf|jpe?g|png|zip|docx?|xlsx?|webp|mp4)$/i.test(u.pathname)) continue
    const son = h.indexOf('</a', m.index); u.hash = ''
    if (baglar.length < 400) baglar.push({ url: u.href, ad: son > 0 && son - m.index < 3000 ? yazisi(h.slice(m.index, son)).slice(0, 120) : '' })
  }
  const metin = `${baslik}. ${tanitim}. ${yazisi(h)}`.slice(0, 200_000)
  eposta.push(...(metin.match(/[\w.+-]{1,40}@[\w-]{1,60}(?:\.[\w-]{2,20}){1,3}/g) ?? []))
  tel.push(...(metin.match(/(?:\+|\b00)\d[\d ()./-]{7,18}\d/g) ?? []))
  for (const m of metin.matchAll(/(?:\btel(?:efono?|efon)?|phone|fon|тел(?:ефон)?)\.?\s?:?\s?(\(?0\d[\d ()./-]{5,16}\d)/giu)) tel.push(m[1])
  return { url, metin, duz: duz(metin), baslik, tanitim, baglar, eposta, tel }
}

/** Yalnızca genel kutular (info@, sales@) ve firmanın kendi adını taşıyan adresler; kişiye ait olabilecek adres alınmaz. */
export function genelEposta(liste: string[], site: string) {
  const alan = alanAdi(site), kok = alan.split('.')[0].replace(/-/g, '')
  const temiz = [...new Set(liste.map((e) => { try { return decodeURIComponent(e) } catch { return e } }).map((e) => e.trim().toLowerCase().replace(/\.$/, '')))]
    .filter((e) => /^[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}$/.test(e) && !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !/example|domain\.|sentry|wixpress/.test(e))
  const kendi = (e: string) => e.endsWith(`@${alan}`) || e.split('@')[1].split('.')[0].replace(/-/g, '') === kok
  const firmaAdi = (e: string) => kok.length > 3 && e.split('@')[0].replace(/[^a-z0-9]/g, '').includes(kok)
  return temiz.find((e) => kendi(e) && genelKutu(e) && !kisisel(e)) ?? temiz.find(firmaAdi) ?? null
}
const TEL: Record<string, [string, RegExp]> = { IT: ['39', /^3/], DE: ['49', /^1[567]/], PL: ['48', /^(4[5]|5[0137]|6[069]|7[2389]|88)/], RO: ['40', /^7/], AE: ['971', /^5/], AZ: ['994', /^(10|5|6|7|99)/], UZ: ['998', /^(20|33|50|77|88|9)/] }
/** Ülke kodlu sabit hat. Cep telefonu kişiye ait olabileceği için alınmaz. */
export function sabitHat(liste: string[], ulke: string) {
  const [kod, cep] = TEL[ulke]
  for (const t of liste) {
    let n = t.replace(/%20/g, ' ').replace(/\(0\)/g, '').replace(/\D/g, '').replace(/^00/, '')
    if (!n.startsWith(kod)) { if (!/^0[1-9]/.test(n) && !(ulke === 'IT' && /^0\d/.test(n))) continue; n = kod + (ulke === 'IT' ? n : n.slice(1)) }
    const yerel = n.slice(kod.length), sade = ulke === 'IT' ? yerel : yerel.replace(/^0/, '')
    if (sade.length < 7 || sade.length > 12 || cep.test(sade)) continue
    return `+${kod} ${sade}`
  }
  return null
}

const ILETISIM = /contatt|kontakt|contact|impressum|контакт|elaqe|aloqa|boglan/, URUNLER = /prodott|produkt|product|produse|produs|продукц|каталог|товар|catalog|katalog|mehsul|mahsulot|assortiment|sortiment|oferta|leistung|servizi|servic|uslug|услуг|xidmet|xizmat|solution/
const ROL = {
  dagitici: /distribut|distribuz|distribui|dystrybu|rivendit|concessionari|handler|fachhandel|vertriebspartner|vertretung|przedstawiciel|reprezentant|rappresentan|дистриб|дилер|официальн\p{L}* представ|resmi temsilci|numayende|distribyut|rasmiy vakil|dealer|importator|importer|импорт[её]р|stockist/gu,
  toptan: /ingrosso|grosshandel|wholesal|hurtown|sprzedaz hurtow|angro|оптов|topdan|ulgurji/gu,
  proje: /impiantist|installazion|installatore|installation|montage|anlagenbau|instalacj|montaz|instalati|instalare|монтаж|qurasdir|o'rnatish|contracting|realizzazione impianti|proiectare|projektowani|проектирован/gu,
  uretici: /produttor|produciamo|produzione propria|fabbrica|costruttor|hersteller|manufacturer|produzent|producent|producator|производител|завод|istehsalci|ishlab chiqaruvchi|fabrica|fabryk/gu,
}
const say = (m: string, r: RegExp) => { r.lastIndex = 0; let n = 0; while (n < 50 && r.exec(m)) n++; return n }

function rolBul(metin: string, terim: RegExp, varsayilan: Firma['tur']): Firma['tur'] {
  const dagitici = say(metin, ROL.dagitici), toptan = say(metin, ROL.toptan), proje = say(metin, ROL.proje), uretici = say(metin, ROL.uretici)
  // "Produttore di valvole": üretici sözü ürünle yan yana geçiyorsa firma rakip olabilir.
  let yanyana = 0; ROL.uretici.lastIndex = 0
  for (let m; yanyana < 20 && (m = ROL.uretici.exec(metin));) { terim.lastIndex = 0; if (terim.test(metin.slice(Math.max(0, m.index - 30), m.index + m[0].length + 40))) yanyana++ }
  if (yanyana && yanyana >= dagitici + toptan) return 'Rakip üretici'
  if (dagitici) return 'Distribütör'
  if (toptan) return 'Toptancı'
  if (proje > 1) return 'Proje firması'
  if (uretici > 1) return 'Makine üreticisi (OEM)'
  return varsayilan
}
const ROL_PUANI: Record<Firma['tur'], Firma['rolPuani']> = { Distribütör: 100, 'Proje firması': 75, 'Makine üreticisi (OEM)': 75, Toptancı: 50, 'Türü belirsiz': 50, Perakendeci: 25, 'Rakip üretici': 0 }

const OLCU = /\b(?:iso ?\d{4,5}|din ?\d{3,5}|en ?\d{3,5}|aisi ?\d{3}l?|pn ?\d{1,3}|dn ?\d{1,4}|ip ?\d{2}|atex|ped|ce|iaf|r ?290|r ?32|r ?410a)\b/g
const sade = (m: string) => m.replace(/\s+/g, '')
/** Yalnızca birebir karşılaştırılabilen işaretler (PN 16, AISI 316, ATEX) eşlenir; yorum katılmaz. */
function teknikEsle(ozellikler: AramaIstegi['urun']['ozellikler'], sayfalar: Okunan[]) {
  const sitede = new Map<string, string>()
  for (const s of sayfalar) for (const m of s.duz.matchAll(OLCU)) if (!/^(ce|ped)$/.test(m[0])) sitede.set(sade(m[0]), s.metin.slice(m.index, m.index + m[0].length))
  return ozellikler.flatMap((o) => {
    const aranan = [...new Set((duz(o.deger).match(OLCU) ?? []).map(sade))]
    const gorulen = aranan.filter((a) => sitede.has(a)).slice(0, 4)
    return gorulen.length ? [{ ozellik: o.ad, deger: `Sitesinde ${gorulen.map((a) => sitede.get(a)).join(', ')} geçiyor`, uyum: gorulen.length === aranan.length ? 'uyar' as const : 'kismen' as const }] : []
  })
}
const alinti = (s: Okunan, i: number, boy: number) => {
  let a = Math.max(0, i - 45), b = Math.min(s.metin.length, i + boy + 60)
  while (a > 0 && a < i && s.metin[a - 1] !== ' ') a++
  while (b < s.metin.length && b > i + boy && s.metin[b] !== ' ') b--
  return `${a ? '…' : ''}${s.metin.slice(a, b).trim()}${b < s.metin.length ? '…' : ''}`
}

type Sonuc = { firma: Firma; urunVar: boolean } | null
async function siteyeBak(a: Aday, ulke: string, t: Terimler, istek: AramaIstegi, tarih: string, rehber: string, getir: Getir, sayac: () => void): Promise<Sonuc> {
  const ac = async (u: string) => { const s = await getir(u); if (!s) return null; sayac(); return sayfaOku(s.url, s.html) }
  const ev = await ac(a.site)
  if (!ev || ev.metin.length < 250) return null
  const robots = await getir(new URL('/robots.txt', ev.url).href)
  const yasak = yasaklar(robots && !robots.html.includes('<') ? robots.html : '')
  if (yasak(new URL(ev.url).pathname)) return null
  const var_ = (m: string, r: RegExp | null) => { if (!r) return false; r.lastIndex = 0; return r.test(m) }
  const bag = ev.baglar.filter((b) => !yasak(new URL(b.url).pathname)).map((b) => ({ ...b, k: duz(`${b.ad} ${decode(b.url).replace(/[-_/]/g, ' ')}`) }))
  const urunBagi = bag.find((b) => var_(b.k, t.asil)) ?? (var_(ev.duz, t.asil) ? undefined : bag.find((b) => var_(b.k, t.yakin)) ?? bag.find((b) => URUNLER.test(b.k)))
  const iletisimBagi = bag.find((b) => ILETISIM.test(b.k))
  const sayfalar = [ev]
  for (const u of new Set([urunBagi?.url, iletisimBagi?.url])) if (u && u !== ev.url) { const s = await ac(u); if (s && alanAdi(s.url) === alanAdi(ev.url)) sayfalar.push(s) }

  const bul = (r: RegExp | null) => {
    if (!r) return null
    let n = 0, ilk: { s: Okunan; i: number; m: string } | null = null
    for (const s of [...sayfalar].sort((x) => (x.url === urunBagi?.url ? -1 : 1))) { r.lastIndex = 0; for (let m; n < 30 && (m = r.exec(s.duz));) { n++; ilk ??= { s, i: m.index, m: s.metin.slice(m.index, m.index + m[0].length) } } }
    return ilk && { ...ilk, n }
  }
  const asil = bul(t.asil), yakin = asil ? null : bul(t.yakin), iz = asil ?? yakin
  const tumu = sayfalar.map((s) => s.duz).join('\n')
  const tur = rolBul(tumu, asil ? t.asil : t.yakin ?? t.asil, GRUPLAR[a.grup][1])
  const eposta = genelEposta(sayfalar.flatMap((s) => s.eposta), ev.url), telefon = sabitHat(sayfalar.flatMap((s) => s.tel), ulke)
  const iletisim = iletisimBagi && sayfalar.some((s) => s.url === iletisimBagi.url) ? iletisimBagi.url : null
  const guclu = asil && (asil.n > 2 || var_(duz(ev.baslik + ev.tanitim), t.asil) || (urunBagi && var_(duz(urunBagi.ad), t.asil)))
  const faaliyet = a.grup === 'z' ? null : `Açık firma rehberindeki faaliyet grubu: ${GRUPLAR[a.grup][0]}.`
  const tanitim = ev.tanitim.length > 30 ? ev.tanitim : ev.baslik
  const neden = asil ? `Sitesinde ürününüzün karşılığı ${asil.n > 1 ? `${asil.n >= 30 ? '30’dan fazla' : asil.n} kez` : 'bir kez'} geçiyor: “${alinti(asil.s, asil.i, asil.m.length)}”`
    : yakin ? `Sitesinde ürününüzün adı görülmedi, ama yakın bir ürün grubu var: “${alinti(yakin.s, yakin.i, yakin.m.length)}”`
    : `Sitesinin açılan sayfalarında ürününüzün adı görülmedi. ${faaliyet ?? 'Adı ilgili sektörü gösteriyor.'}`
  return {
    urunVar: Boolean(iz),
    firma: {
      ad: a.ad, sehir: a.sehir || null, tur, site: new URL(ev.url).origin, rolPuani: ROL_PUANI[tur], urunPuani: guclu ? 100 : asil ? 75 : 50, urunNedeni: neden,
      ozet: tanitim ? `Kendi sitesindeki tanıtımı: “${tanitim.length > 220 ? tanitim.slice(0, 220).replace(/\s\S*$/, '') + '…' : tanitim}”` : faaliyet ?? '',
      guven: guclu && (eposta || telefon) ? 'Yüksek' : iz ? 'Orta' : 'Düşük', teknik: iz ? teknikEsle(istek.urun.ozellikler, sayfalar) : [], sinyal: null, olcek: null,
      eposta, telefon, iletisimSayfasi: iletisim,
      kanit: [
        { iddia: iz ? `“${iz.m}” sözü bu sayfada geçiyor` : 'Firmanın sitesi açıldı, faal görünüyor', url: iz ? iz.s.url : ev.url, tur: 'Firma sitesi', tarih },
        ...(iletisim && (eposta || telefon) ? [{ iddia: 'Genel iletişim bilgisi', url: iletisim, tur: 'Firma sitesi' as const, tarih }] : []),
        { iddia: `Overture Maps açık firma rehberinde kayıtlı${a.sehir ? ` (${a.sehir})` : ''}`, url: 'https://docs.overturemaps.org/attribution/', tur: 'Sektör rehberi', tarih: rehber },
      ],
    },
  }
}
const decode = (u: string) => { try { return decodeURIComponent(new URL(u).pathname) } catch { return u } }

export interface AramaKimligi { ulkeKodu: string; atla: Set<string> }
/** `atla` bakılan alan adlarını tutar ve büyür; "daha fazla firma ara" aynı siteleri yeniden açmaz. */
export async function ucretsizAra(klasor: string, istek: AramaIstegi, { ulkeKodu, atla }: AramaKimligi, tarih: string, ilerle: (i: Ilerleme) => void, getir: Getir = webGetir): Promise<Firma[]> {
  const tur = aramaTuru(istek.urun.ad, istek.urun.hs, istek.urun.kullanim)
  if (!tur) throw new Bildirim('Ürünün türü tanınmadı. Ürün adını daha açık yazın (örneğin “küresel vana”) ya da HS kodunu girin, sonra yeniden deneyin.')
  const t = terimler(tur.terim, ulkeKodu), rehber: string = JSON.parse(readFileSync(join(klasor, 'surum.json'), 'utf8')).tarih
  const sira = (await adaylar(klasor, ulkeKodu, tur.grup, t, atla)).slice(0, EN_COK_SITE)
  const ilerleme: Ilerleme = { arama: 0, sayfa: 0, son: '' }, bulunan: Firma[] = [], yedek: Firma[] = [], son = Date.now() + SURE
  const uygun = () => bulunan.filter((f) => f.rolPuani! >= 50).length
  let i = 0
  await Promise.all(Array.from({ length: ESZAMANLI }, async () => {
    while (i < sira.length && uygun() < HEDEF && Date.now() < son) {
      const a = sira[i++]
      atla.add(alanAdi(a.site))
      ilerleme.arama++; ilerleme.son = alanAdi(a.site); ilerle({ ...ilerleme })
      const s = await siteyeBak(a, ulkeKodu, t, istek, tarih, rehber, getir, () => { ilerleme.sayfa++ }).catch((e) => { console.error('Site okunamadı:', a.site, e); return null })
      if (s && ![...bulunan, ...yedek].some((f) => f.site === s.firma.site)) (s.urunVar ? bulunan : yedek).push(s.firma)
    }
  }))
  ilerle({ ...ilerleme })
  if (sira.length && !ilerleme.sayfa) throw new Bildirim('Firma sitelerine ulaşılamadı. Sunucunun internet erişimini kontrol edip yeniden deneyin.')
  // Ürünü sitesinde görülmeyenler yalnızca liste kısaysa, düşük güvenle eklenir.
  return [...bulunan, ...yedek.filter((f) => f.rolPuani! >= 50).slice(0, Math.max(0, 6 - uygun()))]
}
