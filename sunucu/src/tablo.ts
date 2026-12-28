// Teknik değerleri dil modeli olmadan, katalogdaki tablo ve kalıplardan okur. Küçük model bu işi yapmaz; yanlış satırı kopyalayamaz.
import { urunTuru } from './bilgi.ts'
import type { Hucre, Satir, Sayfa } from './pdf.ts'

export interface Ozellik { ad: string; deger: string; sayfa: number }
export interface Model { ad: string; degerler: Record<string, string> }
export interface Aile { on: string; baslik: string; yazi: string; sayfalar: number[]; ozellikler: Ozellik[]; modeller: Model[] }

const SAYI = String.raw`\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?`
const HUCRE = new RegExp(String.raw`^(?:(?:≤|≥|<|>|max\.?|min\.?)\s*)?(${SAYI})(?:\s*[-–—÷~…]\s*(${SAYI}))?\s*([\p{L}°%"][^\d\s]{0,7}(?:[²³23]|/[\p{L}²³]{1,4}|\(A\))*)?$`, 'u')
const BIRIM = /^(m[³3²2]?\/(h|sa|saat|dk|min|s)|(l|lt)\/(s|sn|h|sa|dk|dak|min)|cfm|gpm|k?w|hp|bg|[km]?va|kcal\/h|btu\/h|m?bar|[km]?pa|psi|mss|mmss|mm ?h2o|[mcµ]?m|inç|inch|in|"|[mc]?m[²2³3]|lt?|litre|k?g|gr|ton|t|t\/h|kg\/h|v|volt|a|amper|hz|°? ?c|°|k|rpm|d\/d|d\/dk|dev\/dk|r\/min|1\/min|min-1|db ?(\(a\)|a)?|%|k?n(\.?m)?|adet|pcs|kg\/m³|w\/mk|v ?\/ ?(ph ?\/ ?)?hz|l\/(gün|day|24h))$/i
const birimMi = (m: string) => BIRIM.test(m.replace(/^[([](.+)[)\]]$/, '$1').trim())

const SOZLUK: [RegExp, string][] = [
  [/^(max(imum|\.)? )?air ?(flow|volume)/i, 'Hava debisi'], [/^water flow/i, 'Su debisi'], [/^(max(imum|\.)? )?flow( rate)?$/i, 'Debi'], [/^static pressure/i, 'Statik basınç'], [/^total pressure/i, 'Toplam basınç'], [/^(working|operating) pressure/i, 'Çalışma basıncı'], [/^pressure drop/i, 'Basınç kaybı'], [/^(max(imum|\.)? )?pressure/i, 'Basınç'],
  [/^motor( power)?$/i, 'Motor gücü'], [/^(rated |nominal )?power/i, 'Güç'], [/^cooling capacity/i, 'Soğutma kapasitesi'], [/^heating capacity/i, 'Isıtma kapasitesi'], [/^heat capacity|^thermal/i, 'Isıl kapasite'], [/^capacity/i, 'Kapasite'], [/^(supply )?voltage|^power supply|^voltaj/i, 'Gerilim'], [/^current/i, 'Akım'], [/^frequency/i, 'Frekans'], [/^(sound|noise)|^ses$/i, 'Ses düzeyi'],
  [/^(net |gross )?weight/i, 'Ağırlık'], [/^(rotation(al)? )?speed|^rpm/i, 'Devir'], [/^(ø|diameter|impeller dia)/i, 'Çap'], [/^(overall )?dimensions?|^size|^boyutlar?|^ölçüler/i, 'Ölçü'], [/^length/i, 'Uzunluk'], [/^width/i, 'Genişlik'], [/^height/i, 'Yükseklik'], [/^depth/i, 'Derinlik'], [/^thickness/i, 'Kalınlık'], [/^(tank )?volume/i, 'Hacim'], [/^refrigerant/i, 'Soğutucu akışkan'], [/^torque/i, 'Tork'],
  [/^(operating |working |max\.? )?temperature/i, 'Çalışma sıcaklığı'], [/^efficiency/i, 'Verim'], [/^connection/i, 'Bağlantı'], [/^head/i, 'Basma yüksekliği'], [/^(filter )?class$/i, 'Sınıf'], [/^protection( class)?|^ip (rating|class)/i, 'Koruma sınıfı'], [/^materials?$/i, 'Malzeme'],
  [/^impeller/i, 'Çark'], [/^frame/i, 'Şase'], [/^(housing|casing|body)/i, 'Gövde'], [/^shaft/i, 'Mil'], [/^gaskets?/i, 'Conta'], [/^plates?$/i, 'Plaka'], [/^blades?/i, 'Kanat'],
]
const TANIDIK = /debi|güç|gücü|basın|kapasite|hac[im]|ağırl|gerilim|voltaj|akım|frekans|devir|hız|çap|ölçü|boyut|uzunluk|genişl|yüksekl|derinl|kalınl|sıcakl|verim|bağlant|malzeme|gövde|koruma|sınıf|ses|gürült|besleme|motor|tork|yoğunl|alan|yüzey|akışkan|gaz|depo|tank|tüketim|çark|conta|emme|basma|gerilme|dayanı|iletken|belge|standart|kaplama|renk|power|flow|pressure|capacity|weight|voltage|speed|temperature|dimension|size|material|noise|sound|current|volume|diameter|efficien|refriger|torque|protection|head\b/i
const PARCA = /^(çark|şase|gövde|mil|conta|plaka|kanat|saplama|kasa|çerçeve|kapak|rotor|salyangoz|vana|boru|disk|sit|küre)$/i
export const ATLA = /^(?!ürün$)(model|seri|tip|type|kod|code|no|adet|quantity|sıra|ürün|product|özellik|teknik|technical|birim|unit|değer|value|açıklama|description)\b|model|seri no|önerilen|paket|teslim|montaj|bakım|fiyat|price|\btel\b|telefon|phone|\bfa(x|ks)|mail|adres|address|web|www|contact|iletişim|kimler|seçenek|option|\bnote?\b|sipariş|order|garanti|sayfa/i
const temiz = (m: string) => m.replace(/\s+/g, ' ').trim()
const buyuk = (m: string) => (m ? m[0].toLocaleUpperCase('tr') + m.slice(1) : m)
export const adla = (ad: string) => { const a = temiz(ad).replace(/[:*]+$/, '').replace(/(?<= )\p{Lu}(?=\p{Ll}{2})/gu, (h) => h.toLocaleLowerCase('tr')); return SOZLUK.find(([k]) => k.test(a))?.[1] ?? buyuk(a) }
export function sayi(m: string) {
  // 1.500 ve 1,850 binlik ayırıcıdır; 1,5 ve 0.12 ondalıktır.
  return Number(m.replace(/[ .,](?=\d{3}(?!\d))/g, (c, i: number) => (/^0*$/.test(m.slice(0, i)) ? c : '')).replace(',', '.'))
}

// Birim, özelliğin ne olduğunu söyler. Katalogdaki veya modelin koyduğu ad bununla denetlenir.
const BIRIMLER: [RegExp, string, RegExp][] = [
  [/^(m[³3]\/(h|sa|s|dk|saat|min)|cfm|gpm|lt?\/(s|sn|h|sa|dk|min))$/i, 'Debi', /debi|kapasite|akış|tüketim|flow|^kv/i], [/^(kw|hp|bg)$/i, 'Güç', /güç|gücü|kapasite|motor|ısıt|soğut|yük|tüketim|power/i], [/^(bar|mbar|[km]?pa|psi)$/i, 'Basınç', /basın|gerilme|dayan|kayb|pressure/i],
  [/^kg$/i, 'Ağırlık', /ağırl|kütle|yük|kapasite|taşıma|şarj|gaz|weight/i], [/^v$/i, 'Gerilim', /gerilim|voltaj|besleme|elektrik/i], [/^hz$/i, 'Frekans', /frekans|besleme/i], [/^db ?(\(a\)|a)?$/i, 'Ses düzeyi', /ses|gürültü/i],
  [/^k?n\.?m$/i, 'Tork', /tork|moment/i], [/^°c$/i, 'Sıcaklık', /sıcak|ısı|nokta/i], [/^(rpm|d\/dk?|dev\/dk|r\/min|1\/min)$/i, 'Devir', /devir|hız/i], [/^m[²2]$/i, 'Yüzey alanı', /alan|yüzey/i],
]
export const birimleAdla = (ad: string, birim: string) => {
  if (/^motor$/i.test(ad) && /^(kw|hp)$/i.test(birim)) return 'Motor gücü'
  if (/^(depo|tank)$/i.test(ad) && /^(l|lt|litre|m³)$/i.test(birim)) return `${ad} hacmi`
  const b = BIRIMLER.find(([k]) => k.test(birim)); return b && !b[2].test(ad) ? b[1] : ad
}

/** "Güç (kW)", "Noise dB(A)", "Ağırlık kg" başlıklarını ad ve birime ayırır. */
function baslikAyir(h: string): [string, string] {
  let ad = temiz(h), birim = ''
  if (/^inch(es)?$|^[İi]nç$/i.test(ad)) return ['Ölçü (inç)', '']
  const simge = /uzunluk|uzunluğ|yüksekli|genişli|derinli|çapı?\b|kalınlı|length|height|width/i.test(ad)
  const db = ad.match(/[([]?dB ?\(A\)[)\]]?/i)
  if (db) { birim = 'dB(A)'; ad = ad.replace(db[0], ' ') }
  ad = ad.replace(/[([]([^()[\]]{1,14})[)\]]/g, (t, ic: string) => { if (birimMi(ic) && !(simge && /^\p{L}$/u.test(ic))) { birim ||= ic.trim(); return ' ' } return /[a-z]x[a-z]|[LWHD]x|[xX×*]/.test(ic) ? ' ' : t })
  const son = temiz(ad).match(/^(.*\p{L}{3,}.*?)[ ,/]+(\S+)$/u)
  if (!birim && son && birimMi(son[2]) && !/^(a|c|k|n|t|v|g|l|m|in)$/i.test(son[2])) { ad = son[1]; birim = son[2] }
  ad = temiz(ad)
  const boyut = ad.match(/^(?:ölçü\p{L}*|boyut\p{L}*|dimensions?) (\p{Lu}\d?)$/iu)
  if (boyut && boyut[1] === boyut[1].toLocaleUpperCase('tr')) return [`Ölçü ${boyut[1]}`, birim]
  if (!birim && /^(ø?\p{L}{1,2}\d?|n-?M)$/iu.test(ad) && !/^(dn|nw|kv|no|ip|pn)$/i.test(ad)) return [`Ölçü ${ad}`, '']
  return [birimleAdla(adla(ad), birim), birim]
}

const birimli = (m: string) => { const h = m.replace(/^(en (çok|az|fazla)|maks(imum|\.)?|up to)\s+/i, '').match(HUCRE); return Boolean(h?.[3] && birimMi(h[3])) }
const sayisal = (m: string) => HUCRE.test(m) || /^[-+–]?\d/.test(m) || /^[-–—]$/.test(m)
/** Model kodu: harf ve rakam birlikte; ölçü, birimli değer, IP55, DN 50 gibi işaretler değil. */
const kodMu = (m: string) => /^(?=.*\d)(?=.*\p{Lu})[\p{L}\d][\p{L}\d\-/.+ ]{1,24}$/u.test(m) && !birimli(m) && !/^(IP|DN|PN|NW|AISI|EN|ISO|DIN|TS|CE|R\d{2,3}\p{L}?$|AC|DC|PH)/iu.test(m) && !/^\d+([.,]\d+)?\s?["x×]/i.test(m) && !/^[\d.,\s–-]+\s?\p{L}{1,3}$/u.test(m)
const etiketMi = (m: string) => /\p{L}{2,}|^ø/iu.test(m) && !/^\d(?!-?\p{L}{3})/u.test(m) && m.length <= 48 && !birimMi(m) && !kodMu(m)
const tanidik = (m: string) => TANIDIK.test(m) || SOZLUK.some(([k]) => k.test(m))
const MODEL_BASLIGI = /^(ürün )?(model|tip|type|kod|code|ürün|product|item)( ?(adı|kodu|no|name|code))?\b/i
const OZELLIK_BASLIGI = /^(teknik )?(özellik(ler)?|veri(ler)?|parametre|parça|bileşen)|^(technical )?(specifications?|data|parameters?|component|part)\b/i

const MALZEME = /AISI|PTFE|EPDM|NBR|FKM|viton|çelik|çeliği|steel|döküm|dökme|cast|pirinç|brass|bronz|alüminyum|alumin|plastik|polyamide?|\bPVC\b|\bPP\b|GG ?\d|WCB|seramik|kauçuk|grafit/i
const STANDART_DEGER = /^(TS |DIN |EN ?\d|ISO ?\d|ASTM |ANSI )/
/** Değerin kendisi alanı belirler: "Gövde | AISI316" gövde malzemesidir, "Bağlantı | EN1092-1" bağlantı standardıdır. */
function degereGore(ad: string, deger: string) {
  if (/^sınıf$/i.test(ad) && /^PN ?\d/.test(deger)) return 'Basınç sınıfı'
  if (/malzeme|standart|sınıf|material/i.test(ad)) return ad
  if (STANDART_DEGER.test(deger)) return `${ad === 'Ölçü' ? 'Boyut' : ad.replace(/lar$|ler$/, '')} standardı`
  return MALZEME.test(deger) && !/\d ?(mm|kg|kw|bar)/i.test(deger) ? `${ad} malzemesi` : ad
}

interface Kayit { model: string | null; ad: string; deger: string; birim: string; sayfa: number }
type Sonuc = { kayitlar: Kayit[]; son: number } | null
const orta = (h: Hucre) => (h.x + h.son) / 2
const ortusme = (a: Hucre, b: Hucre) => Math.min(a.son, b.son) - Math.max(a.x, b.x)
/** Hücrenin sütunu: en çok örtüştüğü, yoksa ortası en yakın olan. */
function sutunBul(h: Hucre, sutunlar: Hucre[]) {
  let en = 0
  sutunlar.forEach((s, i) => { const a = ortusme(h, s), b = ortusme(h, sutunlar[en]); if (a > 0 || b > 0 ? a > b : Math.abs(orta(h) - orta(s)) < Math.abs(orta(h) - orta(sutunlar[en]))) en = i })
  return en
}
/** Birbirini kapsamayan hücreleri sütunlara toplar; birkaç sütunu birden kapsayan geniş hücre sütun kurmaz. */
function sutunKur(hucreler: Hucre[]) {
  const s: Hucre[] = []
  for (const h of [...hucreler].sort((a, b) => a.son - a.x - (b.son - b.x))) {
    const u = s.filter((c) => ortusme(h, c) > 0)
    if (!u.length) s.push({ ...h }); else if (u.length === 1) { u[0].x = Math.min(u[0].x, h.x); u[0].son = Math.max(u[0].son, h.son) }
  }
  return s.sort((a, b) => a.x - b.x)
}
/** Birleşik hücrenin değeri ortada, çevresi boştur. Bütün sütun böyle bölünebiliyorsa değer kapsadığı satırlara yayılır. ara: iki satırın ortasında duran değerler. */
function yay(v: string[], ara: Set<number>) {
  const kapsam: [number, number, string][] = []
  let p = 0
  for (let n = 0; n < v.length; n++) {
    if (!v[n]) continue
    const bas = n; while (ara.has(n) && v[n + 1] === v[n]) n++
    const son = n + bas - p
    if (bas < p || son >= v.length || v.slice(n + 1, son + 1).some(Boolean)) return
    kapsam.push([p, son, v[bas]]); p = son + 1
  }
  if (p === v.length) for (const [a, b, m] of kapsam) v.fill(m, a, b + 1)
}
const yakin = (s: Satir[], j: number, kat: number) => j > 0 && j < s.length && s[j].y - s[j - 1].y <= kat * Math.max(s[j].boy, s[j - 1].boy)

/** Özellikler satırda, modeller sütunda: "Motor gücü | kW | HM-10 | HM-20". */
function cevrikTablo(s: Satir[], i: number, sayfa: number): Sonuc {
  const b = s[i].hucreler
  let ilk = b.findIndex((h, k) => kodMu(h.metin) || (k > 0 && MODEL_BASLIGI.test(b[0].metin) && /^\d+([.,/-]\d+)*$/.test(h.metin)))
  // Modellerin adı kod değil sözcük olabilir: "Özellik | Birim | Compact | Plus"
  const adli = ilk < 0 && b.length > 2 && OZELLIK_BASLIGI.test(b[0].metin) && !b.some((h) => /değer|value/i.test(h.metin)) && b.slice(1).every((h) => h.metin.length < 30)
  if (adli) ilk = /^(birim|unit)/i.test(b[1].metin) ? 2 : 1
  if (ilk < 0 || ilk > 2 || b.length - ilk < 2 || b.slice(0, ilk).some((h) => tanidik(h.metin) && !OZELLIK_BASLIGI.test(h.metin))) return null
  const kodlar = b.slice(ilk)
  if (!adli && !kodlar.every((h) => kodMu(h.metin) || /^\d+([.,/-]\d+)*$/.test(h.metin))) return null
  const sinir = kodlar[0].x - (kodlar[1].x - kodlar[0].son) / 2
  const satirlar: { ad: string; birim: string; deger: (string | undefined)[] }[] = []
  let son = i, bekleyen = '', birSonrakiEk = false
  for (let j = i + 1; j < s.length && yakin(s, j, 4.5); j++) {
    const h = s[j].hucreler
    // Tablo boyunca ortalanmış bölüm başlığı: "Elektrik"
    if (h.length === 1 && orta(h[0]) > sinir && etiketMi(h[0].metin) && !tanidik(h[0].metin) && s[j + 1]?.hucreler.length > 1 && yakin(s, j + 1, 4.5)) { bekleyen = ''; continue }
    let ad = '', birim = ''
    const degerler: Hucre[] = []
    for (const c of h) {
      if (!degerler.length && !birim && birimMi(c.metin) && (c.x < kodlar[0].x || h.length > kodlar.length)) birim = c.metin
      else if (!degerler.length && !birim && !ad && orta(c) < sinir + 1 && !sayisal(c.metin)) ad = c.metin
      else degerler.push(c)
    }
    if (!degerler.length) {
      // Etiketin ortalanmış ikinci satırı ya da bölüm başlığı
      if (!ad) break
      if (birSonrakiEk && satirlar.length && yakin(s, j, 1.7)) { satirlar.at(-1)!.ad += ` ${ad}`; son = j; continue }
      bekleyen = yakin(s, j + 1, 1.7) ? temiz(`${bekleyen} ${ad}`) : ''; birSonrakiEk = false
      if (s[j].hucreler.length === 1 && ad.length > 60) break
      continue
    }
    if (!ad && !bekleyen) break
    birSonrakiEk = !ad && Boolean(bekleyen) || /[(/-]$/.test(ad)
    const deger: (string | undefined)[] = kodlar.map(() => undefined)
    // Eksik hücre varsa önce birleşik hücre denenir: her değer, kapsadığı sütunların tam ortasındadır.
    const kapsam: number[] = []
    if (degerler.length < kodlar.length) for (const d of degerler) {
      const p = kapsam.length ? kapsam.at(-1)! + 1 : 0
      const q = kodlar.findIndex((k, n) => n >= p && Math.abs((orta(kodlar[p]) + orta(k)) / 2 - orta(d)) < (kodlar[1].x - kodlar[0].x) * 0.2)
      if (q < 0) break
      kapsam.push(q)
    }
    if (degerler.length === 1 && kodlar.length > 1) deger.fill(degerler[0].metin)
    else if (kapsam.length === degerler.length && kapsam.at(-1) === kodlar.length - 1) kapsam.forEach((q, n) => deger.fill(degerler[n].metin, n ? kapsam[n - 1] + 1 : 0, q + 1))
    else for (const d of degerler) { const k = sutunBul(d, kodlar); deger[k] = deger[k] ? `${deger[k]} ${d.metin}` : d.metin }
    satirlar.push({ ad: temiz(`${bekleyen} ${ad}`), birim, deger }); bekleyen = ''; son = j
  }
  if (satirlar.length < 2 || !satirlar.some((x) => tanidik(x.ad))) return null
  return { son, kayitlar: satirlar.flatMap((x) => { const [ad, b1] = baslikAyir(x.ad); const birim = x.birim.replace(/[()[\]]/g, (c) => (/db/i.test(x.birim) ? c : '')) || b1; return x.deger.flatMap((d, k) => (d ? [{ model: kodlar[k].metin, ad: birimleAdla(ad, birim), deger: d, birim, sayfa }] : [])) }) }
}

/** Modeller satırda: "Model | Debi (m³/h) | Güç (kW)". Başlık birkaç satır sürebilir, birimler ayrı satırda olabilir. */
function modelTablosu(s: Satir[], i: number, sayfa: number): Sonuc {
  let d = i
  const veriMi = (x: Satir) => { const h = x.hucreler; return h.length > 1 && !h.every((c) => birimMi(c.metin) || !sayisal(c.metin)) && (kodMu(h[0].metin) || h.filter((c) => sayisal(c.metin)).length >= h.length / 2) || kodMu(h[0].metin) }
  while (d < s.length && d - i < 6 && !veriMi(s[d])) { if (d > i && !yakin(s, d, 3)) return null; d++ }
  if (d === i || d >= s.length - (s[d]?.hucreler.length === 1 ? 1 : 0) || d - i >= 6 || !yakin(s, d, 3.5)) return null
  const bas = s.slice(i, d)
  if (!bas.some((x) => x.hucreler.length > 1)) return null
  const govde: Satir[] = []
  let son = d
  for (let j = d; j < s.length && (j === d || yakin(s, j, 4)); j++) {
    const h = s[j].hucreler
    if (j > d && MODEL_BASLIGI.test(h[0].metin) && !/\d/.test(h[0].metin)) break // yeni tablonun başlığı
    const alt = h.length < 3 && h.every((c) => c.metin.length < 30) && (yakin(s, j, 1.7) || j === d || (kodMu(h[0].metin) && s[j + 1]?.hucreler.length > 1)) // hücrenin başka satırdaki parçası
    if (!(h.length > 1 && veriMi(s[j])) && !(h.length > 1 && h.length >= s[d].hucreler.length - 1) && !alt) break
    govde.push(s[j]); son = j
  }
  const sutunlar = sutunKur(govde.flatMap((g) => g.hucreler))
  if (sutunlar.length < 2) return null
  const basliklar = sutunlar.map(() => [] as string[]), birimler = sutunlar.map(() => '')
  // Bütün sütunları adlandıran satır varsa, üstünde tablonun solundan başlayan satır tablonun başlığıdır.
  const tam = bas.findIndex((x) => x.hucreler.length === sutunlar.length)
  for (const x of bas.filter((x, n) => n >= tam || x.hucreler[0].x > sutunlar[0].son)) for (const h of x.hucreler) {
    const kapsanan = sutunlar.flatMap((c, k) => (ortusme(h, c) > (c.son - c.x) * 0.4 ? [k] : [])), hedef = kapsanan.length ? kapsanan : [sutunBul(h, sutunlar)]
    // Dar aralıklı iki başlık tek hücre gibi okunmuş olabilir: "Güç (kW) Ses dB(A)"
    const parca = h.metin.split(/(?<=\)) (?=\p{L})/u)
    if (hedef.length > 1 && parca.length === hedef.length) { hedef.forEach((k, n) => basliklar[k].push(parca[n])); continue }
    for (const k of hedef) if (birimMi(h.metin) && !/^inç$/i.test(h.metin) && !(/^\p{L}$/u.test(h.metin) && (!basliklar[k].length || /ölçü|boyut|dimension/i.test(basliklar[k].join(' '))))) birimler[k] = h.metin.replace(/^[([](.+)[)\]]$/, '$1'); else basliklar[k].push(h.metin)
  }
  // Hücreler satıra dikeyde ortalanır: iki satıra bölünen model adı veya birkaç satırı kapsayan hücre kendi satırının altında üstünde durur.
  const enCok = Math.max(...govde.map((g) => g.hucreler.length))
  const dolu = govde.filter((g) => g.hucreler.length > enCok / 2)
  const uzak = (g: Satir) => Math.min(...dolu.map((c) => Math.abs(c.y - g.y)))
  const capa = govde.filter((g) => dolu.includes(g) || (g.hucreler.length > 1 && uzak(g) > g.boy * 1.4))
  const satirlar = capa.map(() => sutunlar.map(() => ''))
  const ara = sutunlar.map(() => new Set<number>())
  for (const g of govde) {
    const sira = capa.map((c, n) => ({ n, u: Math.abs(c.y - g.y) })).sort((x, y) => x.u - y.u)
    const ortada = !capa.includes(g) && sira[1] && sira[0].u > sira[1].u * 0.75
    for (const h of g.hucreler) {
      const k = sutunBul(h, sutunlar)
      // İki satırın tam ortasındaki değer ikisinindir.
      if (ortada) for (const { n } of sira.slice(0, 2)) { satirlar[n][k] ||= h.metin; ara[k].add(n) }
      else satirlar[sira[0].n][k] = temiz(`${satirlar[sira[0].n][k]} ${h.metin}`)
    }
  }
  sutunlar.forEach((_, k) => { const v = satirlar.map((r) => r[k]); yay(v, ara[k]); v.forEach((m, n) => { satirlar[n][k] = m }) })
  satirlar.forEach((r, n) => { if (!r[0] && n) r[0] = satirlar[n - 1][0] })
  // "DN | Kv | DN | Kv": yan yana iki yarıya bölünmüş tablo alt alta getirilir.
  const yari = sutunlar.length / 2, bas_ = basliklar.map((b, k) => `${b.join(' ')} ${birimler[k]}`)
  if (yari >= 2 && Number.isInteger(yari) && bas_.every((b, k) => b.trim() && b === bas_[(k + yari) % sutunlar.length])) {
    satirlar.push(...satirlar.map((r) => r.splice(yari)).filter((r) => r.some(Boolean)))
    for (const l of [sutunlar, basliklar, birimler]) l.length = yari
  }
  const ad0 = basliklar[0].join(' ')
  if (OZELLIK_BASLIGI.test(ad0)) return null
  // İlk sütun sıra numarasıysa model adı ikinci sütundadır.
  let m = satirlar.every((r, k) => r[0] === String(k + 1)) && satirlar.filter((r) => kodMu(r[1] ?? '')).length > satirlar.length / 2 ? 1 : 0
  const kodlu = satirlar.filter((r) => kodMu(r[m])).length >= satirlar.length * 0.6, modelli = kodlu || MODEL_BASLIGI.test(basliklar[m].join(' '))
  if (!modelli && satirlar.length < 2) return null
  if (!modelli) {
    // Model kodu yoksa ürünü ölçüsü ayırır: DN15, DN20 ...
    m = basliklar.findIndex((b, k) => {
      const v = satirlar.map((r) => r[k])
      return new Set(v).size === v.length && (v.every((x) => /^(DN|NW) ?\d+/i.test(x)) || (/^(dn|nw|anma çapı|nominal çap|ölçü|ebat|size)$/i.test(b.join(' ')) && v.every(Boolean)))
    })
    if (m >= 0) for (const r of satirlar) r[m] = r[m].replace(/\s*\(.*\)$/, '').replace(/^DN /i, 'DN').replace(/^(?=\d+$)/, /^(dn|nw)$/i.test(basliklar[m].join(' ')) ? 'DN' : '')
  }
  const adlar = basliklar.map((b, k) => { const [ad, birim] = baslikAyir(b.join(' ')); const br = birimler[k] || birim; return { ad: k !== m && /^(ürün|product|item)( ?(adı|name))?$/i.test(b.join(' ')) ? 'Ürün' : birimleAdla(ad, br), birim: br } })
  const harf = adlar.some((a) => /^Ölçü \p{Lu}/u.test(a.ad))
  const ortak = harf ? basliklar.flat().map((b) => b.match(/\((mm|cm)\)/)?.[1]).find(Boolean) ?? '' : ''
  adlar.forEach((a) => { const t = a.ad.match(/(?:^|\s)(\p{Lu})$/u); if (harf && t) { a.ad = `Ölçü ${t[1]}`; a.birim ||= ortak } })
  if (!adlar.some((a, k) => k !== m && (a.birim || tanidik(a.ad))) || !satirlar.some((r) => r.some((c, k) => k !== m && /\d/.test(c)))) return null
  const olcu = m >= 0 && satirlar.every((r) => /^(DN|NW)\d/.test(r[m]))
  return { son, kayitlar: satirlar.flatMap((r) => r.flatMap((c, k) => (k === m || !c || c === '*' || !adlar[k].ad || (kodlu && m === 1 && !k) ? [] : [{ model: m < 0 ? null : r[m], ad: degereGore(adlar[k].ad, c), deger: c, birim: adlar[k].birim, sayfa }]))).concat(olcu ? satirlar.map((r) => ({ model: r[m], ad: 'Anma çapı', deger: r[m], birim: '', sayfa })) : []) }
}

/** Tek ürünün künyesi: "Motor gücü | 5,5 kW", "Debi | m³/h | 500" veya yan yana iki çift. */
function kunye(s: Satir[], i: number, sayfa: number): Sonuc {
  const cift = (h: string[]): [string, string, string][] | null => {
    const deger = (m: string) => m.length <= 80
    if (h.length === 1) { const p = h[0].match(/^([^:]{2,45}?)\s*:\s*(.{1,80})$/); return p && etiketMi(p[1]) && (tanidik(p[1]) || birimli(p[2])) ? [[p[1], p[2], '']] : null }
    if (!etiketMi(h[0].replace(/\s*:$/, ''))) return null
    if (h.length === 2) return deger(h[1]) ? [[h[0], h[1], '']] : null
    if (h.length === 3) return birimMi(h[1]) ? [[h[0], h[2], h[1]]] : birimMi(h[2]) ? [[h[0], h[1], h[2]]] : h[1] === ':' ? [[h[0], h[2], '']] : null
    if (h.length === 4 && etiketMi(h[2]) && !etiketMi(h[1])) return [[h[0], h[1], ''], [h[2], h[3], '']]
    if (h.length === 4 && etiketMi(h[2]) && tanidik(h[0]) && tanidik(h[2])) return [[h[0], h[1], ''], [h[2], h[3], '']]
    return null
  }
  const parcali = /^(parça|bileşen|part|component)/i.test(s[i].hucreler[0].metin) && /^(malzeme|material)/i.test(s[i].hucreler[1]?.metin ?? '')
  const p: [string, string, string][] = []
  let j = parcali ? i + 1 : i, son = i, satir = 0
  for (; j < s.length && (j === i || yakin(s, j, 4)); j++) {
    // Yandaki resmin altyazısı künyenin satırları arasına düşebilir.
    if (j > i && s[j].hucreler.length === 1 && s[i].hucreler.length > 1 && s[j].hucreler[0].son < s[i].hucreler[0].x && yakin(s, j + 1, 4)) continue
    const h = s[j].hucreler.map((x) => x.metin), c = cift(parcali ? h.slice(0, 2) : h)
    if (!c) break
    p.push(...c); son = j; satir++
  }
  const iyi = p.filter(([a, d, b]) => parcali || tanidik(a) || b || birimli(d) || MALZEME.test(d) || STANDART_DEGER.test(d))
  if (satir < 2 || iyi.length < Math.max(1, p.length * 0.4)) return null
  return { son, kayitlar: (iyi.length >= p.length * 0.6 ? p : iyi).map(([a, deger, b]) => { const [ad, birim] = baslikAyir(a.replace(/\s*:$/, '')); const br = b || birim || deger.match(HUCRE)?.[3] || ''; return { model: null, ad: parcali && !/malzeme/i.test(ad) ? `${ad} malzemesi` : degereGore(birimleAdla(ad, br), deger), deger: deger.replace(/^:\s*/, ''), birim: b || birim, sayfa } }) }
}

/** Başlık ve hemen altında tek satır değer: "Debi | Basınç" / "500 m³/h | 200 Pa". */
function yatayKunye(s: Satir[], i: number, sayfa: number): Sonuc {
  const a = s[i].hucreler, d = s[i + 1]?.hucreler
  if (a.length < 2 || !yakin(s, i + 1, 3.5) || d.length !== a.length || !a.every((h) => etiketMi(h.metin) && tanidik(h.metin)) || !d.every((h) => birimli(h.metin) || /^\d/.test(h.metin)) || !d.some((h) => birimli(h.metin))) return null
  const alt = s[i + 2]?.hucreler ?? []
  if (alt.length === a.length && yakin(s, i + 2, 3.5) && alt.every((h) => /^\d/.test(h.metin))) return null // birden çok satır: model tablosu
  const ek = alt.length === 1 && yakin(s, i + 2, 1.7) ? sutunBul(alt[0], a) : -1
  return { son: ek < 0 ? i + 1 : i + 2, kayitlar: a.map((h, k) => { const [ad, birim] = baslikAyir(h.metin), deger = k === ek ? `${d[k].metin} ${alt[0].metin}` : d[k].metin; return { model: null, ad: birimleAdla(ad, deger.match(/(\S+)$/)![1]), deger, birim, sayfa } }) }
}

const KOD_ARA = /(?<![\p{L}\d-])(\p{Lu}{1,6}[- ]?\d{1,5}(?:[-/.]?[\p{Lu}\d]{1,5})*)(?![\p{L}\d])/gu
const basliktakiKod = (m: string) => [...m.matchAll(KOD_ARA)].map((k) => k[1]).find((k) => kodMu(k))

interface Bolum { metin: string; sayfa: number; satir: number }
interface Tablo { kayitlar: Kayit[]; baslik: Bolum | null; satir: number }
const GENEL_BASLIK = /teknik|özellik|tablo|ölçü|boyut|performans|kullanım|uygulama|içindekiler|hakkımızda|iletişim|avantaj|malzeme|belge|aksesuar|technical|specification|dimension|feature|performance|contents|about|application|material|details|accessor/i
/** Ürünün adını taşıyan başlık: yazısı iri olan ya da bilinen bir ürün türünü veya model kodunu anan kısa satır. */
const urunBasligi = (s: Satir, govdeBoyu: number) => {
  const m = s.hucreler[0].metin
  if (s.hucreler.length > 1 || m.length > 80 || !/\p{L}{3}/u.test(m) || /[.;,:]$/.test(m)) return false
  const iri = s.boy >= govdeBoyu * 1.2
  return GENEL_BASLIK.test(m) ? iri && Boolean(urunTuru(m)) : iri || (m.length < 50 && (Boolean(urunTuru(m)) || Boolean(basliktakiKod(m))))
}

function tablolariOku(sayfalar: Sayfa[]): { tablolar: Tablo[]; basliklar: Bolum[] } {
  const boylar = sayfalar.flatMap((p) => p.satirlar.flatMap((s) => s.hucreler.map(() => s.boy))).sort((a, b) => a - b), govdeBoyu = boylar[boylar.length >> 1] ?? 10
  const tablolar: Tablo[] = [], basliklar: Bolum[] = []
  // Her sayfada yinelenen satır ürün adı değil, sayfa üst bilgisidir.
  const sayac = new Map<string, number>()
  for (const p of sayfalar) for (const m of new Set(p.satirlar.map((s) => s.hucreler[0].metin))) sayac.set(m, (sayac.get(m) ?? 0) + 1)
  const ustBilgi = new Set([...sayac].filter(([, n]) => n > 2 && n > sayfalar.length * 0.4).map(([m]) => m))
  sayfalar.forEach((p, no) => {
    const s = p.satirlar, n = no + 1
    let baslikKodu: string | undefined
    for (let i = 0; i < s.length; i++) {
      const h = s[i].hucreler
      const t = h.length > 1 ? yatayKunye(s, i, n) ?? (h.length === 2 && tanidik(h[0].metin) ? kunye(s, i, n) : null) ?? cevrikTablo(s, i, n) ?? modelTablosu(s, i, n) ?? kunye(s, i, n) : kunye(s, i, n)
      if (!t) {
        const model = h[0].metin.match(/^(?:model|tip|type)(?: kodu| code)?\s*[:：]\s*(\S.{1,30})$/i)?.[1]
        if (model) { baslikKodu = model; continue }
        if (h.length === 1 && h[0].metin.length < 80) baslikKodu = basliktakiKod(h[0].metin) ?? baslikKodu
        if (urunBasligi(s[i], govdeBoyu) && !ustBilgi.has(h[0].metin)) {
          const o = basliklar.at(-1)
          // İki satıra bölünmüş başlık
          if (o && o.sayfa === n && o.satir === i - 1 && Math.abs(s[i].boy - s[i - 1].boy) < 0.5 && s[i].boy > govdeBoyu * 1.2 && yakin(s, i, 1.7)) o.metin += ` ${h[0].metin}`
          else basliklar.push({ metin: h[0].metin, sayfa: n, satir: i })
          baslikKodu = basliktakiKod(h[0].metin)
        }
        continue
      }
      // Modelin adı tabloda değil, tablonun üstündeki başlıkta olabilir.
      const kayitlar = t.kayitlar.map((k) => ({ ...k, model: k.model ?? baslikKodu ?? null })).filter((k) => !ATLA.test(k.ad) && k.ad.length > 1 && !/^[-–—]?$/.test(k.deger))
      if (kayitlar.length) tablolar.push({ kayitlar, baslik: basliklar.at(-1) ?? null, satir: i })
      i = t.son
    }
  })
  return { tablolar, basliklar }
}

const degerYaz = (k: Pick<Kayit, 'deger' | 'birim'>) => (k.birim && /\d"?$/.test(k.deger) && !k.deger.endsWith('"') ? `${k.deger} ${k.birim}` : k.deger)

/** Bütün modellerdeki en küçük ve en büyük değer; yazıysa farklı değerlerin listesi. */
function ozetle(degerler: string[]): string {
  const e = degerler.map((h) => h.match(HUCRE))
  if (e.every((m) => m) && new Set(e.map((m) => (m![3] ?? '').toLowerCase())).size === 1) {
    const uc = e.flatMap((m) => [m![1], ...(m![2] ? [m![2]] : [])]).sort((a, b) => sayi(a) - sayi(b))
    return temiz(`${uc[0] === uc.at(-1) ? uc[0] : `${uc[0]}–${uc.at(-1)}`} ${e[0]![3] ?? ''}`)
  }
  const farkli = [...new Set(degerler)]
  return farkli.length > 6 || farkli.join(', ').length > 110 ? `${farkli[0]} … ${farkli.at(-1)}` : farkli.join(', ')
}

/** Bir modelin birkaç satırı varsa (örneğin iki devir) değerler sırayla yazılır. */
function cokDeger(d: string[]) {
  if (new Set(d).size === 1) return d[0]
  if (d.length > 4) return ozetle(d)
  const e = d.map((x) => x.match(HUCRE)), birim = e[0]?.[3]
  return birim && e.every((m) => m?.[3] === birim) ? `${d.map((x) => temiz(x.slice(0, x.lastIndexOf(birim)))).join(' / ')} ${birim}` : d.join(' / ')
}

const BELGE = /\b(ATEX|EAC|UKCA|RoHS|AHRI|Eurovent|TSE)\b/g
const STANDART = /\b(?:(?:TS|DIN|EN|ISO|IEC|ASTM)[ -]?)+\d{3,5}(?:-\d+)?\b/g
/** Tablo dışındaki yazıdan yalnızca kalıbı kesin olanlar alınır. */
function yaziOzellikleri(sayfa: string, n: number): Ozellik[] {
  const s: Ozellik[] = [], ekle = (ad: string, deger: string) => { if (deger) s.push({ ad, deger, sayfa: n }) }
  const yazi = sayfa.split('\n').filter((x) => !x.includes(' | ')).join('\n')
  ekle('Koruma sınıfı', sayfa.match(/\bIP ?\d{2}\b/)?.[0] ?? '')
  for (const [, ad, deger] of yazi.matchAll(/(?<![\p{L}\d])(\p{Lu}[\p{L} ]{2,28}): ([^.:;|]{2,50})(?=[.;]|$|\s\p{Lu}[\p{L} ]{2,28}:)/gmu)) {
    const a = adla(ad); if (!ATLA.test(a) && !/\b(ISO|CE)\b/.test(deger)) ekle(PARCA.test(a) && !/\d/.test(deger) ? `${a} malzemesi` : a, temiz(deger))
  }
  const sicaklik = yazi.match(/([-−]\s?\d{1,3})\s*(?:°C)?\s*(?:to|ile|\.\.\.|…|–|\/)\s*([+]?\d{2,3})\s*°C/)
  if (sicaklik) ekle('Çalışma sıcaklığı', `${sicaklik[1].replace(/\s/g, '')} ile ${sicaklik[2]} °C`)
  ekle('Belge', [...new Set([...(/(?<![\p{L}\d])CE(?![\p{L}\d])/u.test(sayfa) ? ['CE'] : []), ...(sayfa.match(BELGE) ?? [])])].join(', '))
  // Yönetim sistemi belgeleri firmaya aittir, ürün özelliği değildir.
  ekle('Standart', [...new Set((sayfa.match(STANDART) ?? []).filter((x) => !/ISO[ -]?(9001|14001|45001|27001|50001)/.test(x)))].slice(0, 3).join(', '))
  return s
}

/** Hiç tablo yoksa, düz yazıda birimiyle geçen ilk değerler alınır. */
function duzYazi(sayfalar: string[]): Ozellik[] {
  const bulunan = new Map<string, Ozellik>()
  sayfalar.forEach((s, i) => { for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\d.,-])(?:${SAYI})(?:\\s?[-–]\\s?(?:${SAYI}))?\\s?(m³/h|m³/sa|m3/h|l/s|kW|HP|mbar|bar|kPa|Pa|kg|V|dB\\(A\\)|rpm|d/d)(?![\\p{L}\\d/])`, 'gu'))) {
    const ad = birimleAdla('', m[1]); if (!bulunan.has(ad)) bulunan.set(ad, { ad, deger: temiz(m[0]), sayfa: i + 1 })
  } })
  return [...bulunan.values()]
}

const ONCE = [/debi|kapasite/i, /anma çapı|nominal çap/i, /basınç|basınc|basma/i, /güç|güc/i, /hac[im]/i, /çap|ön yüz|^ölçü$/i, /sınıf/i, /malzeme/i, /belge/i, /standart/i, /gerilim|besleme/i, /ağırlık/i, /sıcaklık/i]
/** Yalnızca teknik resimde anlamı olan ölçü harfleri: Ölçü L, Ölçü Ød. Model tablosunda durur, özete girmez. */
const SIMGE = /^Ölçü (Ø?\p{L}{1,2}\d?|n-?M)$/iu
const onem = (ad: string) => { const i = ONCE.findIndex((k) => k.test(ad)); return i < 0 ? ONCE.length : i }
const onEk = (m: string) => (kodMu(m) ? m.match(/^\p{Lu}+(?!\p{Ll})/u)?.[0] ?? '' : '')

const EN_COK_URUN = 60
/** Tabloları okur, modelleri ürünlere ayırır; her ürünün özelliklerini ve model model değerlerini çıkarır. */
export function aileler(sayfalar: Sayfa[]): Aile[] {
  const { tablolar, basliklar } = tablolariOku(sayfalar), metinler = sayfalar.map((p) => p.metin)
  // Kodu olmayan veya adı yalnızca sayı olan modeller başlığa göre ayrılır: ürün türü değişince ya da aynı özellikler yeni başlık altında yinelenince yeni ürün başlar.
  let grup = 0, onceki: Tablo | null = null, grupTuru: string | undefined, gorulen = new Set<string>()
  const gruplu = tablolar.map((t) => {
    const adlar = new Set(t.kayitlar.map((k) => k.ad)), tur = urunTuru(t.baslik?.metin ?? '')
    if (onceki && t.baslik && t.baslik !== onceki.baslik && ((tur && grupTuru && tur !== grupTuru) || [...adlar].filter((a) => gorulen.has(a)).length >= 2)) { grup++; gorulen = new Set(); grupTuru = undefined }
    for (const a of adlar) gorulen.add(a)
    onceki = t; grupTuru = tur ?? grupTuru
    return { ...t, grup }
  })
  // Aynı tabloda olan veya aynı ön eki taşıyan modeller tek üründür.
  const ust = new Map<string, string>(), kok = (a: string): string => (ust.get(a) === a ? a : kok(ust.get(a)!))
  const bagla = (a: string, b: string) => { for (const x of [a, b]) if (!ust.has(x)) ust.set(x, x); ust.set(kok(b), kok(a)) }
  const kayitlar = gruplu.flatMap((t, tablo) => {
    const anahtar = (m: string) => (kodMu(m) ? `m:${m}` : `g:${t.grup}`), m = [...new Set(t.kayitlar.flatMap((k) => (k.model ? [k.model] : [])))]
    for (const x of m) { bagla(anahtar(m[0]), anahtar(x)); if (onEk(x)) bagla(anahtar(m[0]), `#${onEk(x)}`) }
    return t.kayitlar.map((k) => ({ ...k, tablo, grup: t.grup, anahtar: k.model ? anahtar(k.model) : null }))
  })
  // Başlığı aynı olan kodsuz tablo (ölçü tablosu gibi) o başlıktaki kodlu ürünündür.
  for (const k of new Set(kayitlar.map((x) => x.grup))) {
    const kodlu = [...new Set(kayitlar.filter((x) => x.grup === k && x.anahtar?.startsWith('m:')).map((x) => kok(x.anahtar!)))]
    if (kodlu.length === 1 && ust.has(`g:${k}`)) bagla(kodlu[0], `g:${k}`)
  }
  const uyeler = (k: string) => [...ust.keys()].filter((x) => kok(x) === k)
  const kokler = [...new Set([...ust.keys()].map(kok))]
  const anilan = metinler.map((s) => kokler.filter((k) => uyeler(k).some((x) => x[0] === '#' && x.length > 2 && new RegExp(`(?<![\\p{L}\\d])${x.slice(1)}(?![\\p{L}])`, 'u').test(s))))
  const tablolu = metinler.map((_, i) => kokler.filter((k) => kayitlar.some((x) => x.sayfa === i + 1 && x.anahtar && kok(x.anahtar) === k)))
  // Modeli yazmayan tablo, sayfasında tek ürün varsa onundur; yoksa kendi başına üründür.
  const sahip = (x: (typeof kayitlar)[number]): string => {
    if (x.anahtar) return kok(x.anahtar)
    const n = x.sayfa - 1, aday = tablolu[n].length ? tablolu[n] : anilan[n]
    if (aday.length === 1) return aday[0]
    const ayni = kayitlar.find((y) => y.anahtar && y.grup === x.grup)
    return ayni ? kok(ayni.anahtar!) : `t:${x.grup}`
  }
  const sahipli = kayitlar.map((x) => ({ ...x, sahip: sahip(x) }))
  const urunler = [...new Set(sahipli.map((x) => x.sahip))]
    // İki özelliği bile olmayan başlıksız parça ayrı ürün sayılmaz.
    .filter((k, _, h) => h.length === 1 || !k.startsWith('t:') || new Set(sahipli.filter((x) => x.sahip === k).map((x) => x.ad)).size > 1).slice(0, EN_COK_URUN)
  const hepsi = sayfalar.map((_, i) => i + 1)
  const ilkTablo = (k: string) => gruplu[sahipli.find((x) => x.sahip === k)!.tablo]
  /** Sayfada birden çok ürün varsa her birinin yazısı kendi başlığından sonraki ürünün başlığına kadardır. */
  const yaziAl = (k: string | null, n: number) => {
    const s = sayfalar[n - 1].satirlar, ustteki = urunler.filter((u) => sahipli.some((x) => x.sahip === u && x.sayfa === n))
    let [bas, son] = [0, s.length]
    if (k && ustteki.length > 1) {
      const yer = ustteki.map((u) => { const t = gruplu[sahipli.find((x) => x.sahip === u && x.sayfa === n)!.tablo]; return { u, y: t.baslik?.sayfa === n ? t.baslik.satir : t.satir } }).sort((a, b) => a.y - b.y)
      const i = yer.findIndex((y) => y.u === k)
      bas = yer[i]?.y ?? 0; son = yer[i + 1]?.y ?? s.length
    }
    return s.slice(bas, son).map((x) => x.hucreler.map((h) => h.metin).join(' | ')).join('\n')
  }

  const kur = (k: string | null, nolar: number[]): Aile => {
    const kendi = sahipli.filter((x) => k === null || x.sahip === k)
    const modeller = new Map<string, Map<string, { tablo: number; degerler: string[] }>>(), gruplar = new Map<string, { degerler: string[]; sayfa: number; tablo: number }>()
    const kodluVar = kendi.some((x) => x.anahtar?.startsWith('m:'))
    for (const x of kendi) {
      const deger = degerYaz(x)
      if (x.model && !(kodluVar && x.anahtar?.startsWith('g:'))) {
        const m = modeller.get(x.model) ?? new Map(), v = m.get(x.ad) ?? { tablo: x.tablo, degerler: [] }
        if (v.tablo !== x.tablo) continue // başka tabloda yinelenen değer
        v.degerler.push(deger); m.set(x.ad, v); modeller.set(x.model, m)
      }
      const g = gruplar.get(x.ad) ?? { degerler: [], sayfa: x.sayfa, tablo: x.tablo }
      if ((!x.model || kodluVar && x.anahtar?.startsWith('g:')) && g.degerler.length && g.tablo !== x.tablo) continue
      g.degerler.push(deger); gruplar.set(x.ad, g)
    }
    const o = new Map<string, Ozellik>([...gruplar].map(([ad, g]) => [ad, { ad, deger: ozetle(g.degerler), sayfa: g.sayfa }]))
    const yazilar = nolar.map((n) => yaziAl(k, n))
    const ek = yazilar.flatMap((y, i) => yaziOzellikleri(y, nolar[i])); if (!kayitlar.length) ek.push(...duzYazi(metinler))
    for (const x of ek) if (!o.has(x.ad)) o.set(x.ad, x)
    return {
      on: k ? uyeler(k).find((x) => x[0] === '#')?.slice(1) ?? '' : '', baslik: k ? ilkTablo(k).baslik?.metin ?? '' : basliklar[0]?.metin ?? '',
      yazi: yazilar.join('\n').split('\n').filter((x) => !x.includes(' | ')).join('\n'), sayfalar: nolar,
      ozellikler: [...o.values()].sort((a, b) => onem(a.ad) - onem(b.ad)).filter((x) => !SIMGE.test(x.ad)).slice(0, 18),
      modeller: [...modeller].slice(0, 60).map(([ad, m]) => ({ ad, degerler: Object.fromEntries([...m].filter(([a, v]) => a !== 'Anma çapı' || v.degerler[0] !== ad).map(([a, v]) => [a, cokDeger(v.degerler)])) })),
    }
  }
  if (urunler.length < 2) return [kur(null, hepsi)]
  return urunler.map((k) => {
    // Birden çok ürünü anan sayfa içindekiler veya karşılaştırma sayfasıdır; tablosu yoksa hiçbirine yazılmaz.
    const t = ilkTablo(k), b = t.baslik && t.baslik.sayfa < t.kayitlar[0].sayfa ? t.baslik.sayfa : 0
    return kur(k, hepsi.filter((n) => n === b || sahipli.some((x) => x.sahip === k && x.sayfa === n) || (!tablolu[n - 1].length && anilan[n - 1].length === 1 && anilan[n - 1][0] === k)))
  })
}
