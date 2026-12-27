// Örnek katalog PDF'lerini üretir. Önce `npm run build`, sonra: node ornek/uret.mjs (Playwright gerekir)
// Ekrandaki her değer ve sayfa numarası src/veri.ts ile karşılaştırılır; uyuşmazsa üretim durur.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { URUNLER } from '../src/veri.ts'
const { chromium } = createRequire(import.meta.url)('playwright')

const yol = (d) => new URL(d, import.meta.url)
const tablo = (bas, satirlar) => `<table><thead><tr>${bas.map((b) => `<th>${b}</th>`).join('')}</tr></thead><tbody>${satirlar.map((s) => `<tr>${s.map((h, i) => (i ? `<td>${h}</td>` : `<th>${h}</th>`)).join('')}</tr>`).join('')}</tbody></table>`
const olcu = (ad, deger) => `<div class="ana"><span>${ad}</span><b>${deger}</b></div>`
const liste = (...m) => `<ul>${m.map((x) => `<li>${x}</li>`).join('')}</ul>`

const ICERIK = {
  fan: { seri: 'SF serisi', sayfalar: [
    ['Kullanım alanları', `<p class="giris">Fabrika havalandırması, toz toplama ve proses havası için tek emişli santrifüj fanlar.</p>
      ${liste('Üretim salonlarında genel havalandırma', 'Ahşap, metal ve gıda tesislerinde toz toplama hatları', 'Kurutma, soğutma ve yakma havası gibi proses uygulamaları')}
      <h3>Kimler kullanır?</h3><p>Tesis kuran mühendislik firmaları, havalandırma distribütörleri ve kendi makinesine fan bağlayan üreticiler.</p>`],
    ['Hava debisi ve basınç', `<div class="analar">${olcu('Hava debisi', '1.500–45.000 m³/sa')}${olcu('Toplam basınç', '400–3.200 Pa')}</div>
      ${tablo(['Model', 'Hava debisi (m³/sa)', 'Toplam basınç (Pa)'], [['SF-250', '1.500–4.000', '400–1.200'], ['SF-315', '3.000–8.000', '500–1.600'], ['SF-400', '5.000–14.000', '600–2.000'], ['SF-560', '9.000–26.000', '700–2.600'], ['SF-710', '16.000–45.000', '800–3.200']])}
      <p class="not">Değerler 20 °C hava sıcaklığı ve deniz seviyesi içindir. En yüksek debi ve en yüksek basınç aynı anda elde edilmez.</p>`],
    ['Motor seçenekleri', `<div class="analar">${olcu('Motor gücü', '1,5–55 kW')}</div>
      ${tablo(['Model', 'Motor gücü (kW)', 'Besleme'], [['SF-250', '1,5–2,2', '400 V, 50 Hz'], ['SF-315', '2,2–5,5', '400 V, 50 Hz'], ['SF-400', '4–11', '400 V, 50 Hz'], ['SF-560', '7,5–30', '400 V, 50 Hz'], ['SF-710', '15–55', '400 V, 50 Hz']])}
      <p class="not">Bütün modeller frekans dönüştürücüyle çalışabilir.</p>`],
    ['Gövde ve malzeme', `${tablo(['Parça', 'Malzeme', 'Seçenek'], [['Gövde', 'Boyalı çelik sac', 'Paslanmaz çelik'], ['Çark', 'Kaynaklı çelik, geriye eğik kanat', 'Aşınmaya dayanıklı çelik'], ['Mil', 'Karbon çeliği', 'Paslanmaz çelik'], ['Şase', 'Kaynaklı profil', 'Titreşim takozlu']])}
      <h3>Teslim biçimi</h3><p>Fan, motoru bağlanmış ve çarkı dengelenmiş halde ahşap palet üzerinde sevk edilir.</p>`],
    ['Belge', `<div class="analar">${olcu('Belge', 'CE')}</div><p class="giris">SF serisindeki bütün modeller CE işareti taşır.</p>
      ${liste('Her fanla birlikte uygunluk beyanı verilir.', 'Kullanım ve bakım kılavuzu Türkçe ve İngilizcedir.')}`],
  ] },
  esanjor: { seri: 'PE serisi', sayfalar: [
    ['Isıl kapasite ve çalışma basıncı', `<p class="giris">Isıtma, soğutma ve ısı geri kazanımı için contalı plakalı ısı eşanjörleri. Mekanik tesisat firmaları ve ısı ekipmanı distribütörleri için.</p>
      <div class="analar">${olcu('Isıl kapasite', '20–4.500 kW')}${olcu('Çalışma basıncı', 'En çok 16 bar')}</div>
      ${tablo(['Model', 'Isıl kapasite (kW)', 'Çalışma basıncı', 'Bağlantı'], [['PE-10', '20–150', 'En çok 16 bar', 'DN 32'], ['PE-30', '100–900', 'En çok 16 bar', 'DN 65'], ['PE-60', '500–4.500', 'En çok 16 bar', 'DN 100']])}
      <p class="not">Kapasite; akışkana, sıcaklık farkına ve plaka sayısına göre değişir.</p>`],
    ['Plaka ve conta malzemesi', `<div class="analar">${olcu('Plaka malzemesi', 'AISI 316 paslanmaz')}</div>
      ${tablo(['Parça', 'Malzeme'], [['Plaka', 'AISI 316 paslanmaz, 0,5 mm'], ['Conta', 'EPDM (su, glikol) veya NBR (yağ)'], ['Gövde', 'Boyalı karbon çeliği'], ['Saplama', 'Galvanizli çelik']])}
      <p class="not">Plakalar sökülüp temizlenebilir. Kapasite, plaka eklenerek sonradan artırılabilir.</p>`],
    ['Belge ve bakım', `<div class="analar">${olcu('Belge', 'CE')}</div><p class="giris">PE serisi CE işaretiyle teslim edilir. Her ürünle birlikte uygunluk beyanı verilir.</p>
      <h3>Bakım</h3>${liste('Basınç kaybı artarsa plakaları sökün ve temizleyin.', 'Contaları her sökümde gözle kontrol edin.', 'Saplamaları kılavuzdaki sırayla sıkın.')}`],
  ] },
  filtre: { seri: 'TF serisi', sayfalar: [
    ['Kullanım alanları', `<p class="giris">Klima santrali, boyahane ve toz toplama hatları için torba filtreler.</p>
      ${liste('Klima santrallerinde ön ve son filtre', 'Boyahane besleme havası', 'Toz toplama hatlarında son kademe')}
      <h3>Kimler kullanır?</h3><p>Bakım firmaları, filtre toptancıları ve kendi santralini işleten tesisler.</p>`],
    ['Filtre sınıfları', `<div class="analar">${olcu('Filtre sınıfı', 'ISO ePM10 – ePM1')}</div>
      ${tablo(['Model', 'Filtre sınıfı', 'Torba sayısı', 'Önerilen kullanım'], [['TF-10', 'ISO ePM10 %60', '6', 'Ön filtre'], ['TF-25', 'ISO ePM2,5 %65', '8', 'Ofis ve üretim alanı'], ['TF-01', 'ISO ePM1 %60', '8', 'Hassas üretim alanı']])}`],
    ['Nominal debi ve ölçüler', `<div class="analar">${olcu('Nominal debi', '900–5.000 m³/sa')}${olcu('Ölçü', '592 × 592 mm ve özel ölçü')}</div>
      ${tablo(['Ön yüz (mm)', 'Derinlik (mm)', 'Nominal debi (m³/sa)'], [['287 × 287', '360', '900'], ['592 × 287', '500', '1.700'], ['592 × 592', '500', '3.400'], ['592 × 592', '635', '5.000']])}
      <p class="not">Özel ölçüler siparişe göre üretilir.</p>`],
    ['Montaj ve değişim', `${liste('Torbalar dikey duracak şekilde takılır.', 'Hava yönü çerçevedeki okla aynı olmalıdır.', 'Basınç farkı 250 Pa değerine ulaşınca filtre değiştirilir.', 'Kullanılmış filtre, topladığı toza göre atık olarak ayrılır.')}
      <h3>Paketleme</h3><p>Filtreler sıkıştırılmadan, karton kutuda dörtlü olarak sevk edilir.</p>`],
    ['Test standardı', `<div class="analar">${olcu('Test standardı', 'ISO 16890')}</div><p class="giris">TF serisinin sınıfları ISO 16890 standardındaki yönteme göre belirtilir.</p>
      <p>Bu standart filtreyi, tuttuğu toz boyuna göre ePM10, ePM2,5 ve ePM1 gruplarına ayırır.</p>`],
  ] },
}

const font = (aile, dosya, kalin) => ['latin', 'latin-ext'].map((k) => `@font-face{font-family:'${aile}';font-weight:${kalin};src:url(data:font/woff2;base64,${readFileSync(yol(`../node_modules/@fontsource/${dosya}/files/${dosya}-${k}-${kalin}-normal.woff2`)).toString('base64')});unicode-range:${k === 'latin' ? 'U+0000-00FF,U+0131,U+2000-206F,U+2212' : 'U+0100-0130,U+0132-024F,U+1E00-1EFF'}}`).join('')
const STIL = `${font('Barlow', 'barlow', 400)}${font('Barlow', 'barlow', 600)}${font('BSC', 'barlow-semi-condensed', 700)}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:400 12.5pt/1.5 Barlow;color:#191a18;-webkit-print-color-adjust:exact}
section{width:210mm;height:297mm;padding:22mm 20mm 26mm;position:relative;break-after:page;overflow:hidden}section:last-child{break-after:auto}
h1,h2,h3{font-family:BSC;font-weight:700;line-height:1.1;margin:0}h1{font-size:46pt}h2{font-size:30pt;margin-bottom:9mm}h3{font-size:16pt;margin:10mm 0 2mm}
p{margin:0 0 4mm}.giris{font-size:15pt}.not{color:#575a54;font-size:11pt;margin-top:5mm}ul{padding-left:6mm;margin:4mm 0}li{margin:2mm 0}
footer{position:absolute;left:20mm;right:20mm;bottom:11mm;border-top:.4mm solid #191a18;padding-top:2.5mm;display:flex;justify-content:space-between;font-size:10pt;color:#575a54}footer b{color:#191a18;font-weight:600}
.kapak{background:#f0662a;padding:0}.kapak div.ust{background:#e3e4df;height:165mm;display:grid;place-items:center}.kapak svg{width:165mm;height:auto}.kapak .alt{padding:14mm 20mm}.kapak .alt p{font-size:16pt;margin:3mm 0 0}.kapak footer{border-color:#191a18;color:#191a18}
.analar{display:flex;gap:8mm;margin:0 0 9mm}.ana{background:#f0662a;padding:5mm 6mm;flex:1}.ana span{display:block}.ana b{font:700 21pt/1.15 BSC}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:3mm 3mm 3mm 0;border-top:.3mm solid #c6c8c1}thead th{border:0;font-weight:400;color:#575a54;font-size:11pt}tbody th{font-weight:600}
.cizim{stroke:#191a18;stroke-width:2;stroke-linejoin:round;fill:none}.cizim .govde{fill:#f0662a}.cizim .agiz,.cizim .nokta{fill:#191a18}.cizim .ic{fill:#fff}.cizim .kanat{stroke-width:4;stroke-linecap:round}.cizim .mil,.cizim .plaka{fill:#c6c8c1}.cizim .ayak{fill:#8d9088}.cizim .eksen{stroke-width:1;stroke-dasharray:14 4 3 4;opacity:.55}.cizim .olcu{stroke-width:1.2}`

const tarayici = await chromium.launch()
const uygulama = await tarayici.newPage()
await uygulama.goto(yol('../dist/index.html').href)
const cizimler = await uygulama.locator('.kataloglar .cizim').evaluateAll((l) => l.map((s) => s.outerHTML))

for (const [i, u] of URUNLER.entries()) {
  const { seri, sayfalar } = ICERIK[u.id]
  if (sayfalar.length + 1 !== u.sayfa) throw new Error(`${u.id}: ${sayfalar.length + 1} sayfa üretildi, veri.ts ${u.sayfa} diyor`)
  for (const o of u.ozellikler) if (o.sayfa && !sayfalar[o.sayfa - 2][1].includes(`<b>${o.deger}</b>`)) throw new Error(`${u.id}: "${o.deger}" sayfa ${o.sayfa} içinde yok`)
  const alt = (n) => `<footer><span>Örnek katalog. Üretici, modeller ve değerler kurgusaldır.</span><b>${n}</b></footer>`
  const s = await tarayici.newPage()
  await s.setContent(`<!DOCTYPE html><html lang="tr"><title>${u.ad}: örnek katalog</title><style>${STIL}</style><section class="kapak"><div class="ust">${cizimler[i]}</div><div class="alt"><h1>${u.ad}</h1><p>${seri} ürün kataloğu, 2026</p></div>${alt(1)}</section>${sayfalar.map(([b, g], n) => `<section><h2>${b}</h2>${g}${alt(n + 2)}</section>`).join('')}</html>`)
  await s.evaluate(() => document.fonts.ready)
  await s.pdf({ path: yol(u.katalog).pathname, preferCSSPageSize: true, printBackground: true })
}
await tarayici.close()
