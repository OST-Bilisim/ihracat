// Ürün türüne göre hazır liste: HS kodu önerisi ve olası alıcılar. Küçük model kod ve alıcı uydurduğu için ona sorulmaz.
// Kodlar HS 2022'nin 6 hanesidir; ülkenin 8-12 haneli kodu ve özel durumlar gümrük müşavirince belirlenir.

/** [firma profilleri, sık alım yapan sektörler] */
const GRUP = {
  iklim: ['HVAC ekipmanı distribütörleri, mekanik tesisat yüklenicileri, klima ve havalandırma sistemi kuran firmalar, proje ve müşavirlik büroları', 'konut ve ticari bina projeleri, oteller, hastaneler, sanayi tesisleri'],
  filtre: ['Filtre toptancıları, klima santrali üreticileri, endüstriyel bakım firmaları, toz toplama sistemi kuran firmalar', 'gıda ve ilaç üretimi, hastaneler, otomotiv ve boyahaneler, sanayi tesisleri'],
  isitma: ['Isıtma ekipmanı distribütörleri, mekanik tesisat yüklenicileri, kazan dairesi kuran firmalar, yapı market zincirleri', 'konut projeleri, oteller, okul ve hastaneler, sanayi tesisleri'],
  pompa: ['Pompa distribütörleri, mekanik tesisat yüklenicileri, su ve atık su arıtma firmaları, sulama sistemi kuran firmalar', 'su ve atık su işletmeleri, bina projeleri, tarımsal sulama, sanayi tesisleri'],
  vana: ['Vana ve bağlantı parçası toptancıları, boru tesisatı yüklenicileri, su, gaz ve proses tesisi kuran firmalar', 'su ve atık su, gıda ve içecek, kimya, enerji ve gaz tesisleri'],
  hava: ['Endüstriyel ekipman bayileri, kompresör servis firmaları, otomotiv servisleri, üretim tesisleri', 'otomotiv, metal, gıda ve ambalaj sanayisi'],
  soguk: ['Endüstriyel soğutma firmaları, soğuk hava deposu kuran yükleniciler, gıda işleme ve lojistik firmaları', 'gıda işleme, soğuk zincir lojistiği, süpermarketler, ilaç ve plastik sanayisi'],
  metal: ['Takım tezgâhı bayileri, sac ve metal işleme atölyeleri, çelik konstrüksiyon üreticileri, makine imalatçıları', 'makine imalatı, çelik konstrüksiyon, otomotiv yan sanayi, beyaz eşya'],
  plastik: ['Plastik işleme makinesi bayileri, ambalaj ve plastik parça üreticileri, kalıphaneler', 'ambalaj, otomotiv yan sanayi, ev gereçleri, inşaat malzemeleri'],
  proses: ['Proses ekipmanı distribütörleri, gıda, kimya ve ilaç üreticileri, anahtar teslim tesis kuran mühendislik firmaları', 'gıda, kimya, ilaç, yapı kimyasalları'],
  gida: ['Endüstriyel mutfak ekipmanı bayileri, otel ve restoran zincirleri, catering ve gıda üretim firmaları', 'oteller, restoranlar, fırın ve pastaneler, hastane ve okul yemekhaneleri'],
  ambalaj: ['Paketleme makinesi bayileri, gıda, içecek ve kozmetik üreticileri, fason dolum ve paketleme firmaları', 'gıda ve içecek, kozmetik, ilaç, temizlik ürünleri'],
  tasima: ['İntralojistik entegratörleri, depo ve lojistik firmaları, liman ve maden işletmeleri, üretim tesisleri', 'lojistik ve depolama, çimento ve madencilik, gıda, otomotiv'],
  elektrik: ['Elektrik malzemesi toptancıları, pano üreticileri, elektrik taahhüt firmaları, makine üreticileri (OEM)', 'inşaat ve altyapı, makine imalatı, enerji, sanayi tesisleri'],
  aktarma: ['Güç aktarma ürünleri distribütörleri, makine üreticileri (OEM), bakım ve yedek parça firmaları', 'makine imalatı, gıda ve ambalaj, madencilik, geri dönüşüm'],
  yapi: ['Yapı malzemesi toptancıları, inşaat yüklenicileri, cephe ve çatı uygulama firmaları, mimarlık büroları', 'konut ve ticari bina, sanayi yapıları, kamu projeleri'],
  boru: ['Boru ve tesisat malzemesi toptancıları, altyapı yüklenicileri, belediyelerin su idareleri, sulama firmaları', 'su ve altyapı projeleri, bina tesisatı, tarımsal sulama, gıda ve kimya tesisleri'],
  baglanti: ['Bağlantı elemanı toptancıları, makine ve çelik konstrüksiyon üreticileri, hırdavat zincirleri', 'makine imalatı, çelik yapı, otomotiv yan sanayi, inşaat'],
  tarim: ['Tarım makinesi bayileri, tarım kooperatifleri, büyük çiftlikler ve sera işletmeleri', 'tarla ve sera üretimi, meyvecilik, peyzaj'],
  olcum: ['Otomasyon ve ölçüm cihazı distribütörleri, sistem entegratörleri, makine üreticileri (OEM), tesis bakım firmaları', 'su ve atık su, enerji, gıda, kimya, bina otomasyonu'],
  mobilya: ['Mobilya toptancıları ve perakende zincirleri, otel ve ofis projesi yüklenicileri, iç mimarlık büroları', 'oteller, ofis projeleri, eğitim kurumları, perakende'],
}
export type Grup = keyof typeof GRUP
export const tipikSektor = (g: Grup) => GRUP[g][1]
type Tur = [RegExp, string, string, Grup, string] // son alan: terim.ts anahtarı
// Özelden genele sıralıdır; ilk eşleşen kazanır.
const TUR_LISTESI: Tur[] = [
  [/fan ?coil/, '8415.83', 'Soğutma ünitesi bulunmayan klima cihazı', 'iklim', 'fancoil'],
  [/(klima|hava) santral|air handling|\bahu\b/, '8415.83', 'Soğutma ünitesi bulunmayan klima cihazı; soğutma ünitesi içeriyorsa 8415.82', 'iklim', 'ahu'],
  [/ısı geri kazan|heat recovery|energy recovery/, '8415.83', 'Soğutma ünitesi bulunmayan klima cihazı; yalnızca eşanjör ise 8419.50', 'iklim', 'hrv'],
  [/rooftop|çatı tipi klima/, '8415.82', 'Soğutma ünitesi içeren klima cihazı', 'iklim', 'rooftop'],
  [/split klima|duvar tipi klima|split air condition/, '8415.10', 'Duvar, tavan veya pencere tipi klima', 'iklim', 'split'],
  [/eşanjör|exchanger|serpantin|\bcoils?\b/, '8419.50', 'Isı değiştirici (eşanjör)', 'iklim', 'esanjor'],
  [/ısı pompa|heat pump/, '8418.61', 'Isı pompası', 'iklim', 'isipompa'],
  [/chiller|soğutma grubu/, '8418.69', 'Soğutma makinesi', 'soguk', 'chiller'],
  [/soğutma kule|cooling tower/, '8419.89', 'Soğutma kulesi', 'soguk', 'kule'],
  [/soğuk oda|soğuk hava depo|cold room/, '8418.69', 'Soğutma tesisi', 'soguk', 'sogukoda'],
  [/(soğutucu|soğutmalı|teşhir) (dolap|dolab|vitrin|reyon)|display (fridge|refrigerator)|buzdolab/, '8418.50', 'Soğutmalı dolap ve teşhir vitrini', 'gida', 'sogukdolap'],
  [/nem alma|dehumidifier|nemlendir|humidifier/, '8479.89', 'Nem alma ve nemlendirme cihazı', 'iklim', 'nem'],
  [/davlumbaz|aspiratör|range hood/, '8414.60', 'Yatay kenarı en çok 120 cm olan davlumbaz', 'gida', 'davlumbaz'],
  [/toz (toplama|tutma)|jet ?filtre|dust collect/, '8421.39', 'Gaz filtreleme ve arıtma cihazı', 'filtre', 'toz'],
  [/su (filtre|arıtma)|water (filter|treatment|purif)|ters ozmoz|reverse osmosis/, '8421.21', 'Su filtreleme ve arıtma cihazı', 'pompa', 'sufiltre'],
  [/filtre|\bfilters?\b/, '8421.39', 'Hava ve gaz filtresi; yalnızca filtre elemanı ise 8421.99', 'filtre', 'filtre'],
  [/hava perde|air curtain/, '8414.59', 'Fan (125 W üstü)', 'iklim', 'havaperde'],
  [/blower|körük|\bfan(ı|lar|ları|s)?\b|vantilatör|ventilator/, '8414.59', 'Fan (125 W üstü); motoru en çok 125 W ise 8414.51', 'iklim', 'fan'],
  [/vakum pomp|vacuum pump/, '8414.10', 'Vakum pompası', 'hava', 'vakum'],
  [/soğutma kompresör|refrigeration compressor/, '8414.30', 'Soğutma cihazı kompresörü', 'soguk', 'sogutmakomp'],
  [/kompresör|compressor/, '8414.80', 'Hava kompresörü; çekilebilir tekerlekli ise 8414.40', 'hava', 'kompresor'],
  [/doz(aj|lama) pomp|dosing pump/, '8413.50', 'Pistonlu veya diyaframlı pompa', 'pompa', 'dozaj'],
  [/dişli pomp|gear pump/, '8413.60', 'Dönel pozitif deplasmanlı pompa', 'pompa', 'pompa'],
  [/pompa|hidrofor|\bpumps?\b|booster set/, '8413.70', 'Santrifüj pompa', 'pompa', 'pompa'],
  [/çek ?valf|check valve/, '8481.30', 'Çekvalf', 'vana', 'cekvalf'],
  [/emniyet (ventil|valf)|safety valve/, '8481.40', 'Emniyet ventili', 'vana', 'emniyet'],
  [/basınç düşürücü|pressure reducing/, '8481.10', 'Basınç düşürücü vana', 'vana', 'basincdusurucu'],
  [/\bvana|valf|\bvalves?\b|musluk|armatür(?!.*(led|aydınlat))|batarya(sı)? (lavabo|mutfak)/, '8481.80', 'Vana, musluk ve benzeri', 'vana', 'vana'],
  [/güneş kolektör|solar (water|collector)/, '8419.12', 'Güneş enerjili su ısıtıcı', 'isitma', 'guneskolektor'],
  [/buhar kazan|steam boiler/, '8402.12', 'Buhar kazanı', 'isitma', 'buhar'],
  [/kazan(ı|lar|ları)?\b|kombi|\bboilers?\b/, '8403.10', 'Merkezi ısıtma kazanı', 'isitma', 'kazan'],
  [/brülör|\bburner/, '8416.20', 'Gaz veya çift yakıtlı brülör; yalnızca sıvı yakıtlı ise 8416.10', 'isitma', 'brulor'],
  [/radyatör|radiator|havlupan/, '7322.19', 'Çelik radyatör; döküm ise 7322.11', 'isitma', 'radyator'],
  [/sıcak hava (üretec|apare)|hot air generator/, '7322.90', 'Sıcak hava üreteci', 'isitma', 'sicakhava'],
  [/şofben|termosifon|water heater/, '8516.10', 'Elektrikli su ısıtıcı', 'isitma', 'sofben'],
  [/\bled\b|aydınlatma|luminaire|projektör/, '9405.42', 'LED aydınlatma armatürü; tavan ve duvar tipi ise 9405.11', 'elektrik', 'led'],
  [/jeneratör|generator set|genset/, '8502.11', 'Dizel jeneratör grubu (75 kVA’ya kadar); 75–375 kVA 8502.12, üstü 8502.13', 'elektrik', 'jenerator'],
  [/redüktör|gear ?box|gear reducer|gear motor/, '8483.40', 'Dişli kutusu ve hız değiştirici', 'aktarma', 'reduktor'],
  [/rulman|bearing/, '8482.10', 'Bilyalı rulman', 'aktarma', 'rulman'],
  [/trafo|transform[ae]t?[oö]r/, '8504.21', 'Sıvı yalıtımlı trafo (650 kVA’ya kadar); tipine ve gücüne göre değişir', 'elektrik', 'trafo'],
  [/inverter|invertör|redresör|\bups\b|kesintisiz güç|frekans konvert|hız kontrol/, '8504.40', 'Statik konvertör', 'elektrik', 'inverter'],
  [/güneş panel|solar panel|pv modul|fotovoltaik/, '8541.43', 'Fotovoltaik panel', 'elektrik', 'pv'],
  [/elektrik pano|kumanda pano|switchboard|control panel/, '8537.10', 'Elektrik kumanda panosu (1.000 V’a kadar)', 'elektrik', 'pano'],
  [/\bkablo|\bcables?\b/, '8544.49', 'Elektrik kablosu (1.000 V’a kadar)', 'elektrik', 'kablo'],
  [/abkant|press brake|bükme/, '8462.23', 'CNC abkant pres; CNC değilse 8462.29', 'metal', 'abkant'],
  [/giyotin|shearing/, '8462.33', 'CNC makas; CNC değilse 8462.39', 'metal', 'giyotin'],
  [/hidrolik pres|hydraulic press/, '8462.61', 'Hidrolik pres (soğuk metal işleme)', 'metal', 'hpres'],
  [/lazer kesim|laser cut/, '8456.11', 'Lazerli kesim tezgâhı', 'metal', 'lazer'],
  [/işleme merkez|machining cent/, '8457.10', 'İşleme merkezi', 'metal', 'isleme'],
  [/torna|\blathe/, '8458.11', 'CNC yatay torna', 'metal', 'torna'],
  [/şerit testere|band saw/, '8461.50', 'Testere tezgâhı', 'metal', 'testere'],
  [/kaynak makine|welding machine/, '8515.39', 'Ark kaynak makinesi; otomatik ise 8515.31', 'metal', 'kaynakmak'],
  [/enjeksiyon makine|injection mou?lding/, '8477.10', 'Plastik enjeksiyon makinesi', 'plastik', 'enjeksiyon'],
  [/ekstr[uü]der|extruder/, '8477.20', 'Ekstrüder', 'plastik', 'ekstruder'],
  [/hamur|ekmek|unlu mamul|bakery|dough/, '8438.10', 'Unlu mamul makinesi', 'gida', 'hamur'],
  [/kırıcı|öğüt|değirmen|crusher|\bmill\b/, '8474.20', 'Kırma ve öğütme makinesi (mineral)', 'proses', 'kirici'],
  [/mikser|karıştırıcı|\bmixers?\b|blender|homojenizat/, '8479.82', 'Karıştırma makinesi', 'proses', 'mikser'],
  [/dolum|etiketleme|kapak kapatma|filling|label+ing/, '8422.30', 'Dolum, kapatma ve etiketleme makinesi', 'ambalaj', 'dolum'],
  [/paketleme|ambalaj makine|shrink|streç|packag?ing machine|wrapping/, '8422.40', 'Paketleme makinesi', 'ambalaj', 'paket'],
  [/pnömatik konvey|pneumatic convey/, '8428.20', 'Pnömatik konveyör', 'tasima', 'pnokonv'],
  [/konvey[öo]r|bantlı taşıyıcı/, '8428.33', 'Bantlı konveyör', 'tasima', 'konveyor'],
  [/vinç|\bcranes?\b/, '8426.11', 'Köprülü vinç', 'tasima', 'vinc'],
  [/forklift|istif makine|reach truck/, '8427.10', 'Elektrikli forklift ve istif makinesi', 'tasima', 'forklift'],
  [/asansör|elevator|\blifts?\b/, '8428.10', 'Asansör', 'yapi', 'asansor'],
  [/bulaşık|dishwash/, '8422.19', 'Endüstriyel bulaşık makinesi', 'gida', 'bulasik'],
  [/(endüstriyel|konveksiyonlu|pizza) fırın|\bovens?\b|\bocak|fritöz|\bfryer/, '8419.81', 'Endüstriyel pişirme cihazı', 'gida', 'firin'],
  [/evye|\bsinks?\b/, '7324.10', 'Paslanmaz çelik evye', 'yapi', 'evye'],
  [/sulama|irrigation|yağmurlama|sprinkler/, '8424.82', 'Tarımsal sulama cihazı', 'tarim', 'sulama'],
  [/pulluk|plough/, '8432.10', 'Pulluk', 'tarim', 'pulluk'],
  [/debimetre|akış ölçer|flow ?meter|seviye (sensör|ölçer)|level (sensor|transmitter)/, '9026.10', 'Sıvı akış ve seviye ölçer', 'olcum', 'debi'],
  [/manometre|basınç (sensör|transmitter|ölçer)|pressure (sensor|transmitter|gauge)/, '9026.20', 'Basınç ölçer', 'olcum', 'mano'],
  [/su sayac|water meter/, '9028.20', 'Sıvı sayacı', 'olcum', 'susayac'],
  [/termostat|thermostat/, '9032.10', 'Termostat', 'olcum', 'termostat'],
  [/basınçlı kap|gaz tüp|hava tank|air receiver|gas cylinder/, '7311.00', 'Basınçlı gaz kabı', 'proses', 'basinckap'],
  [/depolama tank|\bsilo|storage tank/, '7309.00', 'Çelik depo ve silo (300 litre üstü)', 'proses', 'tank'],
  [/pvc boru|pvc pipe/, '3917.23', 'PVC boru', 'boru', 'pvcboru'], [/(hdpe|polietilen|\bpe\b) boru|\b(hd)?pe pipe/, '3917.21', 'Polietilen boru', 'boru', 'peboru'], [/ppr?c? boru|\bppr?c? pipe/, '3917.22', 'Polipropilen boru', 'boru', 'ppboru'],
  [/paslanmaz.*(fittings|dirsek|bağlantı parça)|stainless.*fitting/, '7307.29', 'Paslanmaz boru bağlantı parçası; flanş 7307.21, kaynaklı 7307.23', 'boru', 'pasfit'],
  [/flanş|\bflange/, '7307.91', 'Çelik flanş; paslanmaz ise 7307.21', 'boru', 'flans'], [/çelik boru|steel pipe/, '7306.30', 'Kaynaklı çelik boru', 'boru', 'celikboru'], [/fittings|boru bağlantı/, '7307.99', 'Çelik boru bağlantı parçası; plastik ise 3917.40', 'boru', 'fittings'],
  [/cıvata|\bbolts?\b|\bscrews?\b|\bvida/, '7318.15', 'Cıvata ve vida', 'baglanti', 'civata'],
  [/taş ?yünü|rock ?wool|stone wool/, '6806.10', 'Taş yünü', 'yapi', 'tasyunu'], [/cam ?yünü|glass ?wool/, '7019.80', 'Cam yünü', 'yapi', 'camyunu'],
  [/çelik kapı|steel door/, '7308.30', 'Çelik kapı ve pencere', 'yapi', 'celikkapi'], [/sandviç panel|sandwich panel|çelik konstrüksiyon|steel structure/, '7308.90', 'Çelik yapı elemanı', 'yapi', 'sandvic'],
  [/ofis mobilya|office furniture/, '9403.30', 'Ahşap ofis mobilyası; metal ise 9403.10', 'mobilya', 'ofismob'],
  [/elektrik motor|asenkron motor|electric motor|induction motor/, '8501.52', 'Üç fazlı motor (0,75–75 kW); küçükse 8501.51, büyükse 8501.53', 'elektrik', 'motor'],
]
// \b Türkçe harfleri tanımaz ("kazanım" içinde "kazan" bulur); harfe göre çalışan sınırla değiştirilir.
const SINIR = String.raw`(?:(?<=[\p{L}\d])(?![\p{L}\d])|(?<![\p{L}\d])(?=[\p{L}\d]))`
const harfli = <T extends unknown[]>(l: [RegExp, ...T][]) => l.map(([k, ...x]): [RegExp, ...T] => [new RegExp(k.source.replaceAll('\\b', SINIR), 'u'), ...x])
const TURLER = harfli<[string, string, Grup, string]>(TUR_LISTESI)
const kucuk = (m: string) => m.replace(/I(?=[a-zA-Z])/g, 'ı').toLocaleLowerCase('tr')
// İngilizce büyük I, Türkçe küçültmede ı olur; iki yazım da denenir.
const bul = (m: string) => { const a = kucuk(m), b = m.toLowerCase(); return TURLER.find(([k]) => k.test(a) || k.test(b)) }
/** Terimin ürün grubu; aynı sözcüğü kullanan başka ürünleri ayırmak için */
export const terimGrubu = Object.fromEntries(TUR_LISTESI.map((t) => [t[4], t[3]])) as Record<string, Grup>
export const urunTuru = (m: string) => bul(m)?.[1]
/** Firma araştırmasında kullanılacak ürün türü. Ad tanınmazsa HS kodundan, o da yoksa kullanım yazısından bulunur. */
export function aramaTuru(ad: string, hs: string, kullanim: string): { grup: Grup; terim: string } | null {
  const kod = hs.replace(/\D/g, ''), hsten = (n: number) => kod.length >= n ? TURLER.findLast((t) => t[1].replace('.', '').startsWith(kod.slice(0, n))) : undefined
  const t = bul(ad) ?? hsten(6) ?? hsten(4) ?? bul(kullanim.split('\nOlası alıcılar:')[0])
  return t ? { grup: t[3], terim: t[4] } : null
}

// Sözcük başında aranır; "seramik" sera değildir.
const SEKTORLER = harfli<[string]>(([
  [/hastane|klinik|sağlık|hospital|health/, 'sağlık tesisleri'], [/otel|hotel|restoran|restaurant|mutfak|kitchen|catering/, 'otel ve restoranlar'], [/okul|üniversite|school/, 'eğitim yapıları'], [/ofis|avm|mağaza|office|shopping|retail|market/, 'ofis, mağaza ve AVM projeleri'], [/konut|bina|residential|building/, 'konut ve bina projeleri'],
  [/gıda|içecek|süt(\b| ürün)|food|beverage|dairy/, 'gıda ve içecek üretimi'], [/ilaç|kozmetik|pharma|cosmetic/, 'ilaç ve kozmetik üretimi'], [/kimya|boya(hane| sanayi)|chemical|paint/, 'kimya ve boya sanayisi'], [/plastik (sanayi|üreti|enjeksiyon)|plastics|rubber/, 'plastik ve kauçuk sanayisi'], [/tekstil|textile/, 'tekstil sanayisi'], [/metal (işle|sanayi)|sac işle|demir ?çelik|dökümhane|sheet metal|steel (mill|plant)|foundry/, 'metal sanayisi'], [/otomotiv|automotive|servis istasyon/, 'otomotiv ve servis istasyonları'], [/çimento|maden|cement|mining/, 'çimento ve madencilik'],
  [/atık ?su|arıtma|belediye|wastewater|municipal/, 'su ve atık su işletmeleri'], [/tarım|sera(\b|lar|cı)|hayvancılık|çiftlik|agricultur|greenhouse|farm/, 'tarım ve seracılık'], [/depo(?!l)|lojistik|warehouse|logistic/, 'depo ve lojistik tesisleri'], [/enerji|elektrik santral|petrol|doğal ?gaz|power plant|oil|\bgas\b/, 'enerji, petrol ve gaz tesisleri'], [/gemi|deniz|tersane|marine|ship/, 'gemi ve denizcilik'], [/otopark|tünel|car park|tunnel/, 'otopark ve tünel projeleri'], [/fabrika|endüstriyel|sanayi|factor|industrial|atölye|workshop/, 'fabrika ve atölyeler'], [/şantiye|inşaat|construction/, 'inşaat şantiyeleri'],
] as [RegExp, string][]).map(([k, s]) => [new RegExp(`\\b(?:${k.source})`), s]))

/** ad ve başlıkta ürün türünü arar, bulamazsa kullanım yazısının ilk cümlelerine bakar. */
export function onerler(ad: string, baslik: string, yazi: string) {
  const tur = bul(ad) ?? bul(baslik) ?? bul(yazi.slice(0, 400)), metin = kucuk(`${ad} ${yazi}`)
  const sektor = SEKTORLER.filter(([k]) => k.test(metin)).map(([, s]) => s).slice(0, 5)
  const alici = [tur && `Firma profili: ${GRUP[tur[3]][0]}.`, (sektor.length > 1 || (sektor.length && !tur)) ? `Sektörler: ${sektor.join(', ')}.` : tur && `Sektörler: ${GRUP[tur[3]][1]}.`].filter(Boolean).join('\n')
  return { hs: tur?.[1] ?? '', hsAd: tur?.[2] ?? '', alici }
}
