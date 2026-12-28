// Ücretsiz firma araştırması. Adaylar açık firma rehberinden (Overture Maps) seçilir, her birinin kendi sitesi o anda
// açılır ve ürünün o dildeki karşılığı aranır. Uygunluk üç ayrı puandır: sektörel uyum (firmanın ana işi), teknik ürün uyumu
// (ürün kategorisi, teknik değerler, kullanım alanı) ve satın alma rolü. Zayıf olanı diğerleri örtmez. Sitesi açılmayan firma yazılmaz; metinler siteden alınır, tahmin edilmez.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setImmediate as soluk } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'
import { aramaTuru, terimGrubu, tipikSektor, type Grup } from './bilgi.ts'
import type { AramaIstegi, Ilerleme } from './claude.ts'
import { alanAdiTr, anaIs, cevre, kullanimEsle } from './faaliyet.ts'
import { genelKutu, kisisel, type Eksenler, type Firma } from './dogrula.ts'
import { getir as webGetir, yasaklar, type Getir } from './getir.ts'
import { Bildirim } from './hata.ts'
import { duz, TERIM_ANAHTARLARI, terimler, type Terimler } from './terim.ts'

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

type Cevre = ReturnType<typeof cevre>
/** Bulunan sözcük başka bir işin de adıysa doğru; "шаровый кран" gibi açık adlar değildir. */
const ciftMi = (t: Terimler, m: string) => { if (!t.cift) return false; t.cift.lastIndex = 0; return t.cift.exec(m)?.[0].length === m.length }
/** Sözcük başka bir ürünün adının parçası mı: "istilik nasosu" ısı pompasıdır, santrifüj pompa değil. */
function baskaMi(t: Terimler, metin: string, i: number, boy: number) {
  if (!t.baska) return false
  const bas = Math.max(0, i - 40), parca = metin.slice(bas, i + boy + 40)
  return [...parca.matchAll(t.baska)].some((b) => b.index <= i - bas && b.index + b[0].length >= i - bas + Math.min(boy, 4))
}
interface Aday { ad: string; sehir: string; site: string; grup: string; puan: number; adinda: boolean }
export const alanAdi = (u: string) => new URL(u).hostname.replace(/^www\./, '')
/** Aynı puandakiler arasında sıra sabit ama rastgele görünümlüdür; hep aynı harfle başlayan firmalar gelmez. */
function karma(m: string) { let h = 2166136261; for (let i = 0; i < m.length; i++) h = Math.imul(h ^ m.charCodeAt(i), 16777619); return h >>> 0 }

async function adaylar(klasor: string, ulke: string, grup: Grup, t: Terimler, c: Cevre, atla: Set<string>, yeniden: Set<string>): Promise<Aday[]> {
  const agirlik = Object.fromEntries(ILGI[grup][0].split(' ').map((x) => [x[0], Number(x.slice(1))]))
  const satirlar = gunzipSync(readFileSync(join(klasor, `${ulke}.tsv.gz`))).toString('utf8').split('\n')
  const liste: Aday[] = []
  for (let i = 0; i < satirlar.length; i++) {
    if (i % 4000 === 0) await soluk() // büyük ülkede site diğer isteklere yanıt vermeyi sürdürür
    const [g, ad, sehir, site] = satirlar[i].split('\t')
    if (!site || atla.has(alanAdi(site))) continue
    const m = duz(ad), eski = yeniden.size > 0 && yeniden.has(alanAdi(site))
    t.asil.lastIndex = 0
    if (eski) { liste.push({ ad, sehir, site, grup: g, puan: 100, adinda: false }); continue }
    let puan = agirlik[g] ?? 0
    const ilk = t.asil.exec(m), gecen = ilk && !baskaMi(t, m, ilk.index, ilk[0].length) ? ilk[0] : undefined, adinda = Boolean(gecen && !ciftMi(t, gecen))
    if (adinda) puan += 6
    else if (gecen) puan += 2 // "Kran servis" vana da satabilir, vinç de kiralayabilir
    else if (t.yakin && ((t.yakin.lastIndex = 0), t.yakin.test(m))) puan += 5
    if (ILGILI[grup].test(m)) puan += 4
    if (puan < 1) continue
    if (!adinda && c.yabanci.test(m)) puan -= 6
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
interface Okunan { url: string; basliklar: string; metin: string; duz: string; baslik: string; tanitim: string; baglar: { url: string; ad: string }[]; eposta: string[]; tel: string[] }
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
  const basliklar = [...h.matchAll(/<h[1-3]\b[^<>]{0,1000}>/gi)].slice(0, 40).map((m) => { const son = h.indexOf('</h', m.index); return son > 0 && son - m.index < 2000 ? yazisi(h.slice(m.index, son)) : '' }).join(' . ')
  return { url, basliklar, metin, duz: duz(metin), baslik, tanitim, baglar, eposta, tel }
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
  satici: /vendita|rivendita|negozio|verkauf|onlineshop|online shop|sprzedaz|sklep|vanzare|vanzari|magazin|продаж|магазин|satis|satil|onlayn magaza|sotuv|sotil|do'kon|for sale|supplier|we supply|trading|fornitur|lieferant|dostawca|furnizor|поставщик|поставк|techizatci/gu,
  proje: /impiantist|installazion|installatore|installation|montage|anlagenbau|instalacj|montaz|instalati|instalare|монтаж|qurasdir|o'rnatish|contracting|realizzazione impianti|proiectare|projektowani|проектирован/gu,
  uretici: /produttor|produciamo|produzione propria|fabbrica|costruttor|hersteller|manufacturer|produzent|producent|producator|производител|завод|istehsalci|ishlab chiqaruvchi|fabrica|fabryk/gu,
}
const say = (m: string, r: RegExp) => { r.lastIndex = 0; let n = 0; while (n < 50 && r.exec(m)) n++; return n }

const MAKINE = /machin|macchin|maschin|maszyn|masini|utilaje|equipment|apparat|impianti|anlagen|urzadzen|echipament|оборудован|машин|станк|установк|avadanliq|dezgah|qurgu|uskuna|stanok/
type Rol = Firma['tur']
const ALICI_PUANI: Partial<Record<Rol, Firma['rolPuani']>> = { Distribütör: 100, Toptancı: 75, 'Proje firması': 75, 'Makine üreticisi (OEM)': 75, Satıcı: 50, Perakendeci: 25 }
/** Sitesinde izi görülen bütün roller; bir firma hem distribütör hem tesisat yüklenicisi olabilir. Rehberdeki grup yalnızca iz yoksa, düşük puanla kullanılır. */
function rolBul(metin: string, vitrin: string, terim: RegExp, c: Cevre, rehber: Rol): { turler: Rol[]; puan: Firma['rolPuani']; aciklama: string[] } {
  const yaninda = (r: RegExp, k: RegExp, once: number, sonra: number) => { r.lastIndex = 0; let n = 0; for (let m; n < 20 && (m = r.exec(metin));) { k.lastIndex = 0; if (k.test(metin.slice(Math.max(0, m.index - once), m.index + m[0].length + sonra))) n++ } return n }
  // Satıcılık sözü ürünün alanıyla yan yana ya da tanıtımda geçmelidir; başka bir işin "dealer" sözü sayılmaz.
  const satar = (r: RegExp) => say(vitrin, r) + yaninda(r, c.kendi, 100, 120)
  const dagitici = satar(ROL.dagitici), toptan = satar(ROL.toptan)
  const turler: Rol[] = [
    ...(dagitici ? ['Distribütör' as const] : []), ...(toptan ? ['Toptancı' as const] : []),
    ...(say(vitrin, ROL.proje) || say(metin, ROL.proje) > 1 ? ['Proje firması' as const] : []),
  ]
  // "Produttore di valvole": üretici sözü ürünle yan yana geçiyorsa firma rakip olabilir.
  const rakip = yaninda(ROL.uretici, terim, 30, 40)
  if (rakip && rakip >= dagitici + toptan) return { turler: ['Rakip üretici', ...turler], puan: turler.length ? 25 : 0, aciklama: [turler.length ? `Aynı ürünü kendisi üretiyor görünüyor; ayrıca ${turler.join(' ve ').toLocaleLowerCase('tr')} izi var.` : 'Aynı ürünü kendisi üretiyor görünüyor.'] }
  if (!rakip && say(metin, ROL.uretici) > 1 && yaninda(ROL.uretici, MAKINE, 60, 80)) turler.push('Makine üreticisi (OEM)')
  if (!turler.length && satar(ROL.satici)) return { turler: ['Satıcı'], puan: 50, aciklama: ['Bu alanda satış yapıyor; distribütör ya da toptancı olduğu sitesinde yazmıyor.'] }
  if (turler.length) return { turler, puan: ALICI_PUANI[turler[0]]!, aciklama: [`Sitesinde görülen rol: ${turler.join(', ').toLocaleLowerCase('tr').replace('(oem)', '(OEM)')}.`, ...(rakip ? ['Benzer ürünleri üretiyor da olabilir.'] : [])] }
  if (rehber === 'Türü belirsiz') return { turler: [rehber], puan: null, aciklama: ['Satıcı mı, uygulayıcı mı olduğu sitesinden anlaşılmadı.'] }
  return { turler: [rehber], puan: rehber === 'Perakendeci' ? 25 : 50, aciklama: [`Sitesinde rolünü gösteren bir söz görülmedi; açık firma rehberindeki grubuna göre ${rehber.toLocaleLowerCase('tr')} olabilir.`] }
}

const OLCU = /\b(?:iso ?\d{4,5}|din ?\d{3,5}|en ?\d{3,5}|aisi ?\d{3}l?|pn ?\d{1,3}|dn ?\d{1,4}|ip ?\d{2}|atex|ped|ce|iaf|r ?290|r ?32|r ?410a)\b/g
const sade = (m: string) => m.replace(/\s+/g, '')
// Güç, debi ve basınç: sitede en az iki farklı değer varsa ürünün değeri bu aralığın içinde mi diye bakılır.
const BIRIM: [string, RegExp][] = [
  ['kW', /(\d{1,4}(?:[.,]\d{1,2})?) ?(?:kw|квт)(?![\p{L}\d])/gu], ['m³/sa', /(\d{1,5}(?:[.,]\d{1,2})?) ?(?:m|м)[³3] ?\/ ?(?:h|sa|saat|ч|час|ora|std|godz|soat)(?!\p{L})/gu], ['bar', /(\d{1,4}(?:[.,]\d{1,2})?) ?(?:bar|бар)(?!\p{L})/gu],
]
const sayi = (m: string) => Number(m.replace(',', '.'))
/** Yalnızca karşılaştırılabilen değerler eşlenir: birebir işaretler (PN 16, AISI 316) ve aynı birimdeki aralıklar. Yorum katılmaz. */
function teknikEsle(ozellikler: AramaIstegi['urun']['ozellikler'], sayfalar: Okunan[]) {
  const sitede = new Map<string, string>(), degerler = new Map<string, Set<number>>(BIRIM.map(([b]) => [b, new Set()]))
  for (const s of sayfalar) {
    for (const m of s.duz.matchAll(OLCU)) if (!/^(ce|ped)$/.test(m[0])) sitede.set(sade(m[0]), s.metin.slice(m.index, m.index + m[0].length))
    for (const [b, k] of BIRIM) for (const m of s.duz.matchAll(k)) degerler.get(b)!.add(sayi(m[1]))
  }
  return ozellikler.flatMap((o) => {
    const d = duz(o.deger), aranan = [...new Set((d.match(OLCU) ?? []).map(sade))]
    const gorulen = aranan.filter((a) => sitede.has(a)).slice(0, 4)
    if (gorulen.length) return [{ ozellik: o.ad, deger: `Sitesinde ${gorulen.map((a) => sitede.get(a)).join(', ')} geçiyor`, uyum: gorulen.length === aranan.length ? 'uyar' as const : 'kismen' as const }]
    for (const [b, k] of BIRIM) {
      const bizim = [...d.matchAll(k)].map((m) => sayi(m[1])), l = [...degerler.get(b)!], az = Math.min(...l), cok = Math.max(...l)
      if (bizim.length && l.length > 1 && bizim.every((x) => x >= az && x <= cok)) return [{ ozellik: o.ad, deger: `Sitesindeki değerler ${az.toLocaleString('tr')} ile ${cok.toLocaleString('tr')} ${b} arasında`, uyum: 'kismen' as const }]
    }
    return []
  })
}
const alinti = (s: Okunan, i: number, boy: number) => {
  let a = Math.max(0, i - 45), b = Math.min(s.metin.length, i + boy + 60)
  while (a > 0 && a < i && s.metin[a - 1] !== ' ') a++
  while (b < s.metin.length && b > i + boy && s.metin[b] !== ' ') b--
  return `${a ? '…' : ''}${s.metin.slice(a, b).trim()}${b < s.metin.length ? '…' : ''}`
}

type Sonuc = { firma: Firma; durum: 'uygun' | 'yedek' | 'uymaz' } | null
async function siteyeBak(a: Aday, ulke: string, t: Terimler, c: Cevre, tur_: { grup: Grup; terim: string }, istek: AramaIstegi, tarih: string, rehber: string, getir: Getir, sayac: () => void): Promise<Sonuc> {
  const ac = async (u: string) => { const s = await getir(u); if (!s) return null; sayac(); return sayfaOku(s.url, s.html) }
  const ev = await ac(a.site)
  if (!ev || ev.metin.length < 250) return null
  const robots = await getir(new URL('/robots.txt', ev.url).href)
  const yasak = yasaklar(robots && !robots.html.includes('<') ? robots.html : '')
  if (yasak(new URL(ev.url).pathname)) return null
  const var_ = (m: string, r: RegExp | null) => { if (!r) return false; r.lastIndex = 0; return r.test(m) }
  const bag = ev.baglar.filter((b) => !yasak(new URL(b.url).pathname)).map((b) => ({ ...b, k: duz(`${b.ad} ${decode(b.url).replace(/[-_/]/g, ' ')}`) }))
  const urunMu = (k: string) => { t.asil.lastIndex = 0; const m = t.asil.exec(k); return Boolean(m && !baskaMi(t, k, m.index, m[0].length)) }
  const urunBagi = bag.find((b) => urunMu(b.k)) ?? (urunMu(ev.duz) ? undefined : bag.find((b) => var_(b.k, t.yakin)) ?? bag.find((b) => URUNLER.test(b.k)))
  const iletisimBagi = bag.find((b) => ILETISIM.test(b.k))
  const sayfalar = [ev]
  for (const u of new Set([urunBagi?.url, iletisimBagi?.url])) if (u && u !== ev.url) { const s = await ac(u); if (s && alanAdi(s.url) === alanAdi(ev.url)) sayfalar.push(s) }

  const tumu = sayfalar.map((s) => s.duz).join('\n'), vitrin = duz([a.ad, ev.baslik, ev.tanitim, ...sayfalar.map((s) => s.basliklar), ...ev.baglar.slice(0, 80).map((b) => b.ad)].join(' . '))
  const is = anaIs(tumu, vitrin, tur_.grup, tur_.terim)
  /** İki anlamlı ad, yanında ürünün kendi alanından başka bir söz varsa ve yabancı bir işin sözü yoksa ürün adıdır. */
  const gercek = (metin: string, i: number, m: string) => {
    if (baskaMi(t, metin, i, m.length)) return false
    if (!ciftMi(t, m)) return true
    const cevresi = (n: number) => (metin.slice(Math.max(0, i - n), i) + ' ' + metin.slice(i + m.length, i + m.length + n)).replaceAll(m, ' ')
    return c.kendi.test(cevresi(120)) && !c.yabanci.test(cevresi(40)) && !c.yabanci.test(metin.slice(Math.max(0, i - 25), i + m.length + 25))
  }
  const bul = (r: RegExp | null) => {
    if (!r) return null
    let anlamsiz = ''
    for (const s of [...sayfalar].sort((x) => (x.url === urunBagi?.url ? -1 : 1))) {
      let n = 0; r.lastIndex = 0
      for (let m; n < 60 && (m = r.exec(s.duz)); n++) { if (gercek(s.duz, m.index, m[0])) return { s, i: m.index, m: s.metin.slice(m.index, m.index + m[0].length), anlamsiz: '' }; anlamsiz ||= s.metin.slice(m.index, m.index + m[0].length) }
    }
    return anlamsiz ? { s: ev, i: 0, m: '', anlamsiz } : null
  }
  const asilIz = bul(t.asil), asil = asilIz?.m ? asilIz : null, yakinIz = asil ? null : bul(t.yakin), yakin = yakinIz?.m ? yakinIz : null, iz = asil ?? yakin
  // Öne çıkıyor: ürün başlıkta, tanıtımda ya da menüde; yazının içinde bir kez anılmak yetmez.
  t.asil.lastIndex = 0 // matchAll kalıbın kaldığı yerden başlar
  const one = Boolean(asil && [...vitrin.matchAll(t.asil)].some((m) => !baskaMi(t, vitrin, m.index, m[0].length) && (!ciftMi(t, m[0]) || is.tur === 'kendi' || is.tur === 'komsu')))
  const eposta = genelEposta(sayfalar.flatMap((s) => s.eposta), ev.url), telefon = sabitHat(sayfalar.flatMap((s) => s.tel), ulke)
  const iletisim = iletisimBagi && sayfalar.some((s) => s.url === iletisimBagi.url) ? iletisimBagi.url : null
  const rol = rolBul(tumu, vitrin, asil ? t.asil : t.yakin ?? t.asil, c, is.tur === 'yabanci' ? 'Türü belirsiz' : GRUPLAR[a.grup][1])
  const teknik = iz && is.tur !== 'yabanci' ? teknikEsle(istek.urun.ozellikler, sayfalar) : []
  const kullanim = kullanimEsle(istek.urun.kullanim, tipikSektor(tur_.grup), tumu)
  const faaliyet = a.grup === 'z' ? null : `Açık firma rehberindeki faaliyet grubu: ${GRUPLAR[a.grup][0]}.`
  const tanitim = ev.tanitim.length > 30 ? ev.tanitim : ev.baslik
  const isAdi = is.alan && alanAdiTr(is.alan), baska = asilIz?.anlamsiz || yakinIz?.anlamsiz, yabanci = is.tur === 'yabanci'
  if (!iz && !yabanci && is.tur !== 'kendi') return null // ne ürün ne de ilgili bir iş görüldü
  const alanlar = is.alanlar.map(alanAdiTr), diger = alanlar.filter((x) => x !== isAdi)
  const birebir = teknik.some((x) => x.uyum === 'uyar'), ortak = kullanim.gorulen.length > 0
  const eksenler: Eksenler = {
    sektor: {
      puan: yabanci ? 0 : is.tur === 'kendi' ? (is.kendi >= 5 ? 100 : 75) : is.tur === 'komsu' ? (is.kendi >= 3 ? 75 : 50) : null,
      aciklama: is.tur === 'belirsiz' ? ['Firmanın ana işi sitesinden anlaşılmadı.'] : [`Ana işi: ${isAdi}.${diger.length ? ` Diğer işleri: ${diger.join(', ')}.` : ''}`, yabanci ? 'Bu alandaki firmalar ürününüzün alıcısı değildir.' : is.tur === 'kendi' ? 'Ürününüz bu alanda satılır ve kullanılır.' : is.kendi >= 3 ? 'Ürününüzün alanında da çalışıyor.' : 'Ürününüz bu alanın ana ürünü değil, ama ihtiyaç duyulabilir.'],
    },
    teknik: {
      puan: yabanci ? 0 : one ? (birebir ? 100 : teknik.length || ortak ? 75 : 50) : asil ? (birebir ? 75 : 50) : yakin ? 25 : null,
      aciklama: yabanci ? [baska ? `“${baska}” sözü ürününüz anlamında kullanılmıyor.` : 'Ürününüz bu firmanın işiyle ilgili değil.'] : [
        one ? `“${asil!.m}” başlık, tanıtım veya menüde yer alıyor.` : asil ? `“${asil.m}” yalnızca yazının içinde geçiyor.` : yakin ? `Ürününüz görülmedi, yakın bir ürün grubu var: “${yakin.m}”.` : 'Açılan sayfalarda ürününüz görülmedi.',
        teknik.length ? teknik.map((x) => `${x.ozellik}: ${x.deger}`).join('. ') + '.' : 'Karşılaştırılabilen bir teknik değer görülmedi.',
        ortak ? `Ortak kullanım alanı: ${kullanim.gorulen.join(', ')}.` : 'Ortak bir kullanım alanı görülmedi.',
      ],
    },
    rol: { puan: rol.puan, aciklama: rol.aciklama },
  }
  const neden = is.tur === 'yabanci' ? `Ana işi ürününüzle ilgili değil: ${isAdi}.${baska ? ` Sitesindeki “${baska}” sözü ürününüz anlamında kullanılmıyor.` : ''}`
    : one ? `Ürününüzün karşılığı öne çıkan ürünleri arasında: “${alinti(asil!.s, asil!.i, asil!.m.length)}”${isAdi ? ` Ana işi: ${isAdi}.` : ''}`
    : asil ? `Ürününüzün adı sitesinde geçiyor ama öne çıkan ürünü olduğu görülmedi: “${alinti(asil.s, asil.i, asil.m.length)}”`
    : yakin ? `Sitesinde ürününüzün adı görülmedi, ama yakın bir ürün grubu var: “${alinti(yakin.s, yakin.i, yakin.m.length)}”`
    : `Sitesinin açılan sayfalarında ürününüzün adı görülmedi. Ana işi: ${isAdi}.`
  return {
    durum: is.tur === 'yabanci' ? 'uymaz' : iz ? 'uygun' : 'yedek',
    firma: {
      ad: a.ad, sehir: a.sehir || null, tur: rol.turler[0], turler: rol.turler, alanlar, site: new URL(ev.url).origin, eksenler, urunNedeni: neden,
      // Eski iki puan, üç puanı bilmeyen yerler içindir.
      urunPuani: yabanci ? 25 : Math.max(50, eksenler.teknik.puan ?? 0) as Firma['urunPuani'], rolPuani: rol.puan ?? 50,
      ozet: tanitim ? `Kendi sitesindeki tanıtımı: “${tanitim.length > 220 ? tanitim.slice(0, 220).replace(/\s\S*$/, '') + '…' : tanitim}”` : faaliyet ?? '',
      guven: one && is.tur !== 'belirsiz' && rol.puan !== null && (eposta || telefon) ? 'Yüksek' : iz && is.tur !== 'belirsiz' ? 'Orta' : 'Düşük', teknik, sinyal: null, olcek: null,
      eposta, telefon, iletisimSayfasi: iletisim,
      kanit: [
        { iddia: iz && is.tur !== 'yabanci' ? `“${iz.m}” bu sayfada yer alıyor` : 'Firmanın sitesi açıldı, faal görünüyor', url: iz && is.tur !== 'yabanci' ? iz.s.url : ev.url, tur: 'Firma sitesi', tarih },
        ...(iletisim && (eposta || telefon) ? [{ iddia: 'Genel iletişim bilgisi', url: iletisim, tur: 'Firma sitesi' as const, tarih }] : []),
        { iddia: `Overture Maps açık firma rehberinde kayıtlı${a.sehir ? ` (${a.sehir})` : ''}`, url: 'https://docs.overturemaps.org/attribution/', tur: 'Sektör rehberi', tarih: rehber },
      ],
    },
  }
}
const decode = (u: string) => { try { return decodeURIComponent(new URL(u).pathname) } catch { return u } }

export interface AramaKimligi { ulkeKodu: string; atla: Set<string> }
/** Ana işi ürüne yabancı olduğu için elenen firma; listede nedeniyle durur, aday sayılmaz. */
export const elendi = (f: Firma) => f.urunPuani !== null && f.urunPuani < 50
const EKSENLER = ['sektor', 'teknik', 'rol'] as const, EN_COK_ZAYIF = 10
const saglam = (f: Firma) => EKSENLER.every((e) => (f.eksenler![e].puan ?? 0) >= 50)
/** `atla` bakılan alan adlarını tutar ve büyür; "daha fazla firma ara" aynı siteleri yeniden açmaz. */
export async function ucretsizAra(klasor: string, istek: AramaIstegi, { ulkeKodu, atla }: AramaKimligi, tarih: string, ilerle: (i: Ilerleme) => void, getir: Getir = webGetir): Promise<Firma[]> {
  const tur = aramaTuru(istek.urun.ad, istek.urun.hs, istek.urun.kullanim)
  if (!tur) throw new Bildirim('Ürünün türü tanınmadı. Ürün adını daha açık yazın (örneğin “küresel vana”) ya da HS kodunu girin, sonra yeniden deneyin.')
  const yeniden = new Set((istek.yeniden ?? []).filter((u) => URL.canParse(u)).map(alanAdi)), hedef = HEDEF + Math.min(yeniden.size, HEDEF)
  const t = terimler(tur.terim, ulkeKodu, TERIM_ANAHTARLARI.filter((a) => terimGrubu[a] !== tur.grup)), c = cevre(tur.grup, tur.terim), rehber: string = JSON.parse(readFileSync(join(klasor, 'surum.json'), 'utf8')).tarih
  const sira = (await adaylar(klasor, ulkeKodu, tur.grup, t, c, atla, yeniden)).slice(0, EN_COK_SITE)
  const ilerleme: Ilerleme = { arama: 0, sayfa: 0, son: '' }, bulunan: Firma[] = [], yedek: Firma[] = [], uymayan: Firma[] = [], son = Date.now() + SURE
  // Hedef, üç puanı da en az orta olan firma sayısıdır; zayıf adaylar aramayı erken bitirmez.
  const uygun = () => bulunan.filter(saglam).length
  let i = 0
  await Promise.all(Array.from({ length: ESZAMANLI }, async () => {
    while (i < sira.length && uygun() < hedef && Date.now() < son) {
      const a = sira[i++]
      atla.add(alanAdi(a.site))
      ilerleme.arama++; ilerleme.son = alanAdi(a.site); ilerle({ ...ilerleme })
      const s = await siteyeBak(a, ulkeKodu, t, c, tur, istek, tarih, rehber, getir, () => { ilerleme.sayfa++ }).catch((e) => { console.error('Site okunamadı:', a.site, e); return null })
      if (s && ![...bulunan, ...yedek, ...uymayan].some((f) => f.site === s.firma.site)) ({ uygun: bulunan, yedek, uymaz: uymayan })[s.durum].push(s.firma)
    }
  }))
  ilerle({ ...ilerleme })
  if (sira.length && !ilerleme.sayfa) throw new Bildirim('Firma sitelerine ulaşılamadı. Sunucunun internet erişimini kontrol edip yeniden deneyin.')
  // Bir puanı zayıf ya da bilinmeyen firmalar sınırlı sayıda, güçlüden zayıfa eklenir; ürünü sitesinde görülmeyenler yalnızca liste kısaysa.
  const toplam = (f: Firma) => EKSENLER.reduce((n, e) => n + (f.eksenler![e].puan ?? 0), 0), zayif = bulunan.filter((f) => !saglam(f)).sort((x, y) => toplam(y) - toplam(x)).slice(0, EN_COK_ZAYIF)
  const liste = [...bulunan.filter(saglam), ...zayif, ...yedek.filter((f) => f.rolPuani! >= 50).slice(0, Math.max(0, 6 - uygun() - zayif.length))]
  // Elenenlerin birkaçı nedeniyle birlikte gönderilir; arayüz bunları aday saymaz, ayrı gösterir.
  return [...liste, ...uymayan.slice(0, 10)]
}
