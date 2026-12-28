// Teknik değerleri dil modeli olmadan, katalogdaki tablo ve kalıplardan okur. Küçük model bu işi yapmaz; yanlış satırı kopyalayamaz.
export interface Ozellik { ad: string; deger: string; sayfa: number }
export interface Aile { on: string; sayfalar: number[]; ozellikler: Ozellik[] }

const SAYI = String.raw`\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?`
const HUCRE = new RegExp(String.raw`^(?:(?:≤|≥|<|>|max\.?|min\.?)\s*)?(${SAYI})(?:\s*[-–—÷~…/]\s*(${SAYI}))?\s*([\p{L}°%"][^\d\s]{0,7}(?:[²³23]|/[\p{L}²³]{1,4}|\(A\))*)?$`, 'u')
const SOZLUK: [RegExp, string][] = [
  [/^(max\.? )?(air ?flow|air volume)/i, 'Hava debisi'], [/^flow( rate)?$/i, 'Debi'], [/^static pressure/i, 'Statik basınç'], [/^total pressure/i, 'Toplam basınç'], [/^(working|operating) pressure/i, 'Çalışma basıncı'], [/^pressure drop/i, 'Basınç kaybı'], [/^pressure/i, 'Basınç'],
  [/^motor power/i, 'Motor gücü'], [/^(rated )?power/i, 'Güç'], [/^(heating|cooling|heat) capacity|^thermal/i, 'Isıl kapasite'], [/^capacity/i, 'Kapasite'], [/^(supply )?voltage|^power supply/i, 'Gerilim'], [/^current/i, 'Akım'], [/^frequency/i, 'Frekans'], [/^(sound|noise)/i, 'Ses düzeyi'],
  [/^(net |gross )?weight/i, 'Ağırlık'], [/^(rotation(al)? )?speed|^rpm/i, 'Devir'], [/^(ø|diameter|impeller dia)/i, 'Çap'], [/^(dimensions?|size)/i, 'Ölçü'], [/^length/i, 'Uzunluk'], [/^width/i, 'Genişlik'], [/^height/i, 'Yükseklik'], [/^depth/i, 'Derinlik'], [/^thickness/i, 'Kalınlık'], [/^volume/i, 'Hacim'],
  [/^(operating |working |max\.? )?temperature/i, 'Çalışma sıcaklığı'], [/^efficiency/i, 'Verim'], [/^connection/i, 'Bağlantı'], [/^head/i, 'Basma yüksekliği'], [/^(filter )?class/i, 'Sınıf'], [/^materials?$/i, 'Malzeme'],
  [/^impeller/i, 'Çark'], [/^frame/i, 'Şase'], [/^(housing|casing|body)/i, 'Gövde'], [/^shaft/i, 'Mil'], [/^gaskets?/i, 'Conta'], [/^plates?$/i, 'Plaka'], [/^blades?/i, 'Kanat'], [/^motor$/i, 'Motor'],
]
const PARCA = /^(çark|şase|gövde|mil|conta|plaka|kanat|saplama|kasa|çerçeve|kapak|rotor|salyangoz|vana|boru)$/i
export const ATLA = /model|seri|^(tip|type|kod|code|no|adet|quantity|sıra)$|önerilen|paket|teslim|montaj|bakım|fiyat|price|tel|phone|fa(x|ks)|mail|adres|address|web|www|contact|iletişim|kimler|seçenek|option|note|^not$/i
const temiz = (m: string) => m.replace(/\s+/g, ' ').trim()
const buyuk = (m: string) => (m ? m[0].toLocaleUpperCase('tr') + m.slice(1) : m)
export const adla = (ad: string) => { const a = temiz(ad); return SOZLUK.find(([k]) => k.test(a))?.[1] ?? buyuk(a) }
export function sayi(m: string) {
  // 1.500 ve 1,850 binlik ayırıcıdır; 1,5 ve 0.12 ondalıktır.
  return Number(m.replace(/[ .,](?=\d{3}(?!\d))/g, (c, i: number) => (/^0*$/.test(m.slice(0, i)) ? c : '')).replace(',', '.'))
}

function baslikAyir(h: string): [string, string] {
  const db = h.match(/dB ?\(A\)/i)
  if (db) return [adla(h.replace(/[([]?dB ?\(A\)[)\]]?/i, '')), 'dB(A)']
  const b = h.match(/^(.+?)\s*[([]([^()[\]]{1,10})[)\]]$/)
  return b ? [adla(b[1]), b[2].trim()] : [adla(h), '']
}

interface Tablo { sayfa: number; baslik: string[]; satirlar: string[][] }
function tablolar(sayfa: string, n: number): Tablo[] {
  const s = sayfa.split('\n').map((x) => x.split(' | ').map(temiz)), sonuc: Tablo[] = []
  for (let i = 0; i < s.length; i++) {
    const baslik = s[i]
    if (baslik.length < 2 || baslik.some((h) => /^\d/.test(h) || h.length > 45) || !/\p{L}|ø/iu.test(baslik.join(''))) continue
    let j = i + 1
    while (j < s.length && s[j].length === baslik.length) j++
    if (j - i < 3) continue // en az iki satır
    sonuc.push({ sayfa: n, baslik, satirlar: s.slice(i + 1, j) }); i = j - 1
  }
  return sonuc
}

/** Bir sütunun bütün modellerdeki en küçük ve en büyük değeri; yazıysa farklı değerlerin listesi. */
function sutun(hucreler: string[], birim: string): string {
  const dolu = hucreler.filter((h) => !/^[-–—]?$/.test(h))
  if (!dolu.length) return ''
  const e = dolu.map((h) => h.match(HUCRE))
  if (e.every((m) => m) && new Set(e.map((m) => m![3] ?? '')).size === 1) {
    const uc = e.flatMap((m) => [m![1], ...(m![2] ? [m![2]] : [])]).sort((a, b) => sayi(a) - sayi(b))
    return temiz(`${uc[0] === uc.at(-1) ? uc[0] : `${uc[0]}–${uc.at(-1)}`} ${e[0]![3] ?? birim}`)
  }
  const farkli = [...new Set(dolu)]
  return farkli.length > 4 || farkli.some((f) => f.length > 50) ? '' : `${farkli.join(', ')}${birim && /\d$/.test(farkli[0]) ? ` ${birim}` : ''}`
}

const kodOnEki = (t: Tablo) => {
  const on = t.satirlar.map((r) => r[0].match(/^(\p{Lu}{1,6})[ -]?\d/u)?.[1])
  return on[0] && on.every((o) => o === on[0]) ? on[0] : ''
}

function tabloOzellikleri(t: Tablo): Ozellik[] {
  const al = (ad: string, deger: string) => (deger && ad.length > 1 && !ATLA.test(ad) ? [{ ad, deger, sayfa: t.sayfa }] : [])
  const parcaTablosu = /^(parça|bileşen|part|component|özellik|specification|teknik özellik)/i.test(t.baslik[0])
  if (parcaTablosu) {
    const malzeme = /^(malzeme|material)/i.test(t.baslik[1])
    return t.satirlar.flatMap((r) => { const [ad, birim] = baslikAyir(r[0]); return al(malzeme && !/malzeme/i.test(ad) ? `${ad} malzemesi` : ad, r[1].length > 70 ? '' : r[1] + (birim && /\d$/.test(r[1]) ? ` ${birim}` : '')) })
  }
  return t.baslik.flatMap((h, k) => {
    if (!k && !/[([].+[)\]]$/.test(h)) return [] // ilk sütun model adıdır
    const [ad, birim] = baslikAyir(h)
    return al(ad, sutun(t.satirlar.map((r) => r[k]), birim))
  })
}

const BELGE = /\b(ATEX|EAC|UKCA|RoHS|AHRI|Eurovent|TSE)\b/g
const STANDART = /\b(?:(?:TS|DIN|EN|ISO|IEC|ASTM)[ -]?)+\d{3,5}(?:-\d+)?\b/g
/** Tablo dışındaki yazıdan yalnızca kalıbı kesin olanlar alınır. */
function yaziOzellikleri(sayfa: string, n: number): Ozellik[] {
  const s: Ozellik[] = [], ekle = (ad: string, deger: string) => { if (deger) s.push({ ad, deger, sayfa: n }) }
  const yazi = sayfa.split('\n').filter((x) => !x.includes(' | ')).join('\n')
  ekle('Koruma sınıfı', sayfa.match(/\bIP ?\d{2}\b/)?.[0] ?? '')
  for (const [, ad, deger] of yazi.matchAll(/(?<![\p{L}\d])(\p{Lu}[\p{L} ]{2,28}): ([^.:;|]{2,50})(?=[.;]|$|\s\p{Lu}[\p{L} ]{2,28}:)/gu)) {
    const a = adla(ad); if (!ATLA.test(a) && !/\b(ISO|CE)\b/.test(deger)) ekle(PARCA.test(a) && !/\d/.test(deger) ? `${a} malzemesi` : a, temiz(deger))
  }
  const sicaklik = yazi.match(/([-−]\s?\d{1,3})\s*(?:°C)?\s*(?:to|ile|\.\.\.|…|–|\/)\s*([+]?\d{2,3})\s*°C/)
  if (sicaklik) ekle('Çalışma sıcaklığı', `${sicaklik[1].replace(/\s/g, '')} ile ${sicaklik[2]} °C`)
  ekle('Belge', [...new Set([...(/(?<![\p{L}\d])CE(?![\p{L}\d])/u.test(sayfa) ? ['CE'] : []), ...(sayfa.match(BELGE) ?? [])])].join(', '))
  // Yönetim sistemi belgeleri firmaya aittir, ürün özelliği değildir.
  ekle('Standart', [...new Set((sayfa.match(STANDART) ?? []).filter((x) => !/ISO[ -]?(9001|14001|45001|27001|50001)/.test(x)))].slice(0, 3).join(', '))
  return s
}

// Birim, özelliğin ne olduğunu kesin söyler. Modelin koyduğu ad da bununla denetlenir.
const BIRIMLER: [RegExp, string, RegExp][] = [
  [/^(m³\/(h|sa|s|dk)|m3\/h|cfm|l\/(s|h|dk|min))$/i, 'Debi', /debi|kapasite|akış/i], [/^(kw|hp)$/i, 'Güç', /güç|gücü|kapasite|motor/i], [/^(bar|mbar|k?pa)$/i, 'Basınç', /basın/i],
  [/^kg$/i, 'Ağırlık', /ağırl|kütle|yük|kapasite/i], [/^v$/i, 'Gerilim', /gerilim|voltaj|besleme/i], [/^hz$/i, 'Frekans', /frekans|besleme/i], [/^db(\(a\))?$/i, 'Ses düzeyi', /ses|gürültü/i],
  [/^°c$/i, 'Sıcaklık', /sıcak|ısı/i], [/^(rpm|d\/d|dev\/dk)$/i, 'Devir', /devir|hız/i], [/^m²$/i, 'Yüzey alanı', /alan|yüzey/i],
]
export const birimleAdla = (ad: string, birim: string) => { const b = BIRIMLER.find(([k]) => k.test(birim)); return b && !b[2].test(ad) ? b[1] : ad }

/** Hiç tablo yoksa, düz yazıda birimiyle geçen ilk değerler alınır. */
function duzYazi(sayfalar: string[]): Ozellik[] {
  const bulunan = new Map<string, Ozellik>()
  sayfalar.forEach((s, i) => { for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\d.,-])(?:${SAYI})(?:\\s?[-–]\\s?(?:${SAYI}))?\\s?(m³/h|m³/sa|m3/h|l/s|kW|HP|mbar|bar|kPa|Pa|kg|V|dB\\(A\\)|rpm|d/d)(?![\\p{L}\\d/])`, 'gu'))) {
    const ad = birimleAdla('', m[1]); if (!bulunan.has(ad)) bulunan.set(ad, { ad, deger: temiz(m[0]), sayfa: i + 1 })
  } })
  return [...bulunan.values()]
}

const ONCE = [/debi|kapasite/i, /basınç|basınc/i, /güç|güc/i, /çap|ölçü|ön yüz/i, /sınıf/i, /malzeme/i, /belge/i, /standart/i, /gerilim|besleme/i, /ağırlık/i, /sıcaklık/i]
const onem = (ad: string) => { const i = ONCE.findIndex((k) => k.test(ad)); return i < 0 ? ONCE.length : i }

/** Model kodlarının ön ekine göre (AX-315, RV-250) ürün ailelerini ayırır ve her birinin özelliklerini toplar. */
export function aileler(sayfalar: string[]): Aile[] {
  const tumu = sayfalar.flatMap((s, i) => tablolar(s, i + 1))
  const onler = [...new Set(tumu.map(kodOnEki).filter(Boolean))].slice(0, 5)
  const gecen = sayfalar.map((s) => onler.filter((o) => new RegExp(`(?<![\\p{L}\\d])${o}(?![\\p{L}])`, 'u').test(s)))
  const kur = (on: string, nolar: number[]): Aile => {
    const o = new Map<string, Ozellik>()
    const ham = nolar.flatMap((n) => [...tumu.filter((t) => t.sayfa === n && (!on || !kodOnEki(t) || kodOnEki(t) === on)).flatMap(tabloOzellikleri), ...yaziOzellikleri(sayfalar[n - 1], n)])
    if (!tumu.length) ham.push(...duzYazi(sayfalar))
    for (const x of ham) if (!o.has(x.ad)) o.set(x.ad, x)
    return { on, sayfalar: nolar, ozellikler: [...o.values()].sort((a, b) => onem(a.ad) - onem(b.ad)).slice(0, 10) }
  }
  if (onler.length < 2) return [kur('', sayfalar.map((_, i) => i + 1))]
  // Birden çok aileyi anan sayfa içindekiler veya karşılaştırma sayfasıdır; hiçbir aileye yazılmaz.
  return onler.map((on) => kur(on, gecen.flatMap((g, i) => (g.length === 1 && g[0] === on ? [i + 1] : [])))).filter((a) => a.sayfalar.length)
}
