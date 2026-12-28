// Firmanın ana işi. Sitede geçen farklı sektör sözcüklerine bakılır; bir sözcüğün kaç kez geçtiği sayılmaz.
// Ürün adının anlamı da buradan anlaşılır: "kran" boru ve suyun yanında vana, ekskavatörün yanında vinçtir.
import type { Grup } from './bilgi.ts'
import { duz, kokler } from './terim.ts'

// Sözcük kökleri; sıra İngilizce, İtalyanca, Almanca, Lehçe, Romence, Rusça, Azerbaycan Türkçesi, Özbekçe. $ tam sözcük demektir.
const ALAN = {
  tesisat: ['boru ve tesisat', 'pipe|piping|plumbing|sanitary|water supply|sewage|faucet|valve|fitting|flange|idraulic|idrosanitar|tubi$|tubo$|tubazion|valvol|raccord|rubinett|sanitari|acquedott|bagni$|bagno$|sanitar|rohrleitung|rohre$|armaturen|wasserversorgung|badezimmer|flansch|hydraulik|hydrauliczn|rury$|rurociag|wodociag|kanalizac|zawor|robinet|conducte|teava|tevi$|canalizare|fitinguri|instalatii sanitare|сантех|трубопровод|трубы|водоснаб|канализац|задвижк|шаровые кран|запорн|фитинг|смесител|santexnik|boru|su techizat|kanalizasiya|unitaz|lavabo|fitinq|siyirtme|klapan|krant|flans|quvur|suv ta\'minot|kanalizatsiya|fiting|jo\'mrak|dn ?\\d|pn ?\\d'],
  isitma: ['ısıtma', 'heating|boiler|radiator|riscaldament|caldai|termosifon|heizung|heizkorper|warmwasser|ogrzewani|kotly|grzejnik|incalzire|centrale termice|calorifer|отоплен|котел|котл|радиатор отопл|istilik|qazan|kombi$|isitme|isitish|qozon|isitgich'],
  iklim: ['iklimlendirme ve havalandırma', 'hvac|ventilation|air condition|air handling|ductwork|climatizzazion|ventilazion|condizionament|trattamento aria|canali aria|klimaanlage|klimatechnik|luftungs|luftungstechnik|klimatyzac|wentylac|climatizare|ventilatie|aer conditionat|вентиляц|кондиционир|климатическ|воздуховод|ventilyasiya|havalandirma|kondisioner|iqlim|shamollatish|konditsioner|ventilyatsiya'],
  sogutma: ['endüstriyel soğutma', 'refrigerat|chiller|cold storage|cold room|cooling system|refrigerazion|celle frigo|frigorifer|kaltetechnik|kuhlanlage|kuhlraum|chlodnictw|chlodnicz|frigorific|холодильн|чиллер|soyuducu|soyutma sistem|soyuq anbar|sovutgich|muzlatgich|sovutish tizim'],
  su: ['su arıtma, pompa ve sulama', 'water treatment|wastewater|pump|irrigation|reverse osmosis|acque reflue|depurazion|elettropomp|irrigazion|trattamento acque|wasseraufbereitung|abwasser|pumpen|bewasserung|uzdatniani|oczyszczalni|pompy|nawadniani|tratarea apei|epurare|pompe|irigatii|водоочист|водоподготов|насос|орошен|полив|su temizleme|nasos|suvarma|suv tozalash|sug\'orish|su cen'],
  elektrik: ['elektrik ve aydınlatma', 'electrical|lighting|cables|switchgear|transformer|electrician|impianti elettrici|illuminazion|quadri elettrici|materiale elettrico|elektrotechnik|elektroinstallation|beleuchtung|schaltschrank|elektryczn|oswietleni|electrice|iluminat|electrician|электротех|электромонтаж|электрооборуд|светильник|кабельн|elektrik avadanliq|elektrik mal|isiqlandirma|elektrik mehsul|elektr jihoz|yoritish'],
  gunes: ['enerji, petrol ve gaz', 'oil and gas|oil & gas|refinery|power plant|energy|solar panel|petrochem|petrolifer|gas naturale|energia|fotovoltaic|energietechnik|photovoltaik|energetyk|fotowoltai|energetic|petrol|нефтегаз|нефтян|газов|энергетик|neft|qaz avadanliq|enerji|energetika|neft-gaz|gaz ta\'minot'],
  olcum: ['otomasyon ve ölçüm', 'automation|instrumentation|sensors|measurement|plc$|scada|automazion|strumentazion|sensori|misura|automatisierung|messtechnik|sensorik|automatyk|aparatura kontrolno|pomiar|automatizari|masurare|автоматизац|кипиа|измерительн|датчик|avtomatlasdirma|olcu cihaz|avtomatlashtirish|o\'lchash asbob'],
  makine: ['sanayi makinesi ve ekipmanı', 'machinery|industrial equipment|machine tool|cnc$|spare parts for machin|macchinari|macchine industriali|macchine utensili|attrezzature industriali|maschinenbau|werkzeugmaschine|industriebedarf|maszyn|obrabiark|urzadzenia przemyslowe|utilaje|masini unelte|echipamente industriale|станк|промышленное оборудован|оборудование для производств|dezgah|senaye avadanliq|avadanliqlarin techizat|stanok|sanoat uskuna|kompresor|kompressor|bearing|rulment|подшипник|cuscinetti|walzlager|lozysk'],
  metalurji: ['inşaat demiri ve demir çelik', 'rebar|reinforcing steel|reinforcement bar|billet|rolling mill|steel beam|steelmaking|tondo per cemento|tondino|laminati|acciaieria|travi in acciaio|betonstahl|bewehrungsstahl|stahltrager|walzwerk|stahlhandel|prety zbrojeniow|stal zbrojeniow|ksztaltowniki|wyroby hutnicze|otel beton|fier beton|laminate|profile metalice|арматура а|арматурн|металлопрокат|швеллер|двутавр|катанк|insaat armatur|armatur a ?\\d|a ?500|a ?400|polad armatur|polad istehsal|metal prokat|sveller|katanka|metallurgiya|poladeritme|demir-beton|po\'lat armatur|armatura a ?\\d|metall prokat|qora metall'],
  metal: ['metal işleme', 'metalworking|sheet metal|welding|metal fabrication|lavorazione metall|lamiera|carpenteria metallica|metallverarbeitung|blechbearbeitung|schweiss|obrobka metali|spawalnic|prelucrare metal|confectii metalice|debitare|металлообработ|металлоконструкц|сварочн|metal emal|metal konstruksiya|qaynaq|metall konstruksiya|payvandlash'],
  plastik: ['plastik', 'plastics|injection mould|injection mold|polymer|materie plastiche|stampaggio|kunststofftechnik|spritzgu|tworzyw sztucznych|wtrysk|mase plastice|injectie|пластмасс|полимер|plastik mehsul|polimer|plastmassa'],
  ambalaj: ['ambalaj ve paketleme', 'packaging|bottling|labelling|labeling|shrink|imballagg|confezionament|etichett|verpackung|abfull|etikett|opakowan|pakowani|etykiet|ambalaje|ambalare|imbuteliere|упаковк|упаковочн|розлив|этикет|qablasdirma|etiket|qadoqlash|yorliq'],
  mutfak: ['gıda ekipmanı ve endüstriyel mutfak', 'catering equipment|commercial kitchen|horeca|bakery equipment|food service|attrezzature ristorazione|cucine professionali|panificazion|grosskuche|gastronomiebedarf|gastrotechnik|backereitechnik|gastronomiczn|piekarnicz|echipamente horeca|utilaje panificatie|bucatarii profesionale|хлебопекарн|для ресторанов|пищевое оборудован|metbex avadanliq|restoran avadanliq|corek avadanliq|oshxona uskuna|restoran uskuna|non yopish'],
  proses: ['kimya, ilaç ve proses', 'chemical|pharmaceutical|process engineering|process plant|chimic|farmaceutic|impianti di processo|chemie|verfahrenstechnik|anlagenbau|chemiczn|farmaceutyczn|chimice|химическ|фармацевтич|технологическое оборудован|kimya|eczaciliq mehsul|kimyo|cement|cemento|zement|цемент|sement|mining|miniera|bergbau|горнодобыва'],
  istif: ['forklift, depo ve malzeme taşıma', 'forklift|pallet|warehouse|conveyor|intralogistic|material handling|carrelli elevatori|magazzin|scaffalatur|trasportator|gabelstapler|fordertechnik|lagertechnik|regalsystem|wozki widlowe|magazynow|przenosnik|stivuitoare|rafturi|depozitare|погрузчик|складск|конвейер|стеллаж|avtoyukleyici|anbar|konveyer|yuklagich|ombor'],
  vinc: ['vinç ve iş makinesi', 'excavator|bulldozer|backhoe|crane rental|mobile crane|tower crane|construction machinery|earthmoving|aerial platform|wheel loader|heavy equipment|escavator|autogru|gru a torre|piattaforme aeree|macchine movimento terra|noleggio gru|bagger$|autokran|baumaschinen|kranverleih|hebebuhne|koparki|koparek|dzwig|zurawi|maszyny budowlane|podnosnik|excavatoare|excavator|macara|macarale|buldozer|utilaje de constructii|nacele|экскаватор|автокран|бульдозер|спецтехник|башенн|автовышк|манипулятор|подъемн|самосвал|мостовые кран|кран-балк|ekskavator|avtokran|buldozer|xususi texnika|agir texnika|qule kran|yuk qaldiran|is makine|vinc$|vincler|yukqaldiran|korpulu kran|sebetli kran|avtosebet|manipulyator|samosval|kran icar|kranlarin icar|kran kiraye|texnika icar|tonluq kran|maxsus texnika|ko\'prikli kran|yuk ko\'tar|texnika ijara|jcb|caterpillar|liebherr|komatsu|xcmg'],
  yapi: ['yapı ve inşaat', 'construction company|building materials|contractor|roofing|insulation|facade|impresa edile|materiali edili|costruzioni|edilizia|isolament|serramenti|coperture|bauunternehm|baustoff|dachdeck|dammung|fassade|hochbau|materialy budowlane|budownictw|firma budowlana|dachy|izolacj|elewacj|materiale de constructii|constructii civile|acoperis|izolatii|строительн|стройматериал|кровл|утеплени|фасад|insaat|tikinti|izolyasiya|fasad|damortuyu|qurilish|izolyatsiya'],
  tarim: ['tarım', 'agricultur|farm machinery|greenhouse|tractor|agricol|trattor|serre$|landtechnik|landmaschinen|traktor|gewachshaus|rolnicz|ciagnik|szklarni|tractoare|sere$|сельхоз|сельскохозяйств|трактор|теплиц|kend teserrufat|istixana|qishloq xo\'jali|issiqxona'],
  mobilya: ['mobilya ve iç mekân', 'furniture|interior design|office chair|arredament|mobili$|mobel$|buromobel|einrichtung|meble|mebli|mobilier|мебел|mebel|interyer'],
  hirdavat: ['hırdavat', 'hardware store|power tools|hand tools|fasteners|ferramenta|utensileria|viteria|bulloneria|eisenwaren|werkzeug|befestigungstechnik|schrauben|narzedzi|srub|scule$|scule electrice|organe de asamblare|suruburi|инструмент|крепеж|метиз|elektrik aletler|el aletleri|berkitme|asbob-uskuna|mahkamlash'],
  oto: ['otomotiv ve yedek parça', 'car parts|auto parts|car repair|car service|car wash|tyre|engine oil|vehicle|autoricambi|autofficina|autolavaggio|pneumatici|officina meccanica auto|autoteile|autowerkstatt|kfz|reifen|czesci samochodow|warsztat samochodow|myjnia|opony|piese auto|service auto|spalatorie auto|anvelope|автозапчаст|автосервис|автомойк|шиномонтаж|автомобил|ehtiyat hisse|avtomobil|avtoservis|avtoyuma|teker$|tekerler|ehtiyot qism|avtoyuvish|shinomontaj'],
  guzellik: ['güzellik, sağlık ve tıbbi cihaz', 'epilation|hair removal|cosmetic|beauty|dermatolog|clinic|medical|dental|skin care|patient|epilazion|estetic|cosmetic|ambulatorio|dentist|medicale|bellezza|haarentfernung|kosmetik|medizin|zahnarzt|praxis$|epilacj|kosmety|medyczn|stomatolog|gabinet|epilare|cosmetice|infrumusetare|medicale|clinica|эпиляц|косметолог|косметик|медицинск|стоматолог|клиник|epilyasiya|epilyator|epilasyon|lazer cihaz|estetik|solyari|kosmetolo|kosmetik|gozellik|tibbi|klinika|stomatolo|deri$|epilyatsiya|go\'zallik|tibbiy|shifoxona'],
  ev: ['ev, giyim ve kişisel tüketim', 'fashion|clothing|shoes|pillow|bedding|toys|jewel|perfume|smartphone|laptop|abbigliament|scarpe|cuscini letto|materass|giocattol|gioiell|bekleidung|schuhe|kissen|spielzeug|schmuck|handy$|odziez|obuwie|poduszk|zabawki|bizuteri|imbracaminte|incaltaminte|perne$|jucarii|bijuterii|одежд|обувь|подушк|игрушк|ювелир|смартфон|ноутбук|geyim|ayaqqabi|yastiq|oyuncaq|zinet|telefonlar|noutbuk|kiyim|poyabzal|yostiq|o\'yinchoq|smartfon'],
  hizmet: ['hizmet, eğitim ve medya', 'real estate|law firm|insurance|travel agency|tourism|hotel booking|web design|software development|digital marketing|news|training course|accounting|funeral|immobiliar|avvocat|assicurazion|agenzia viaggi|sviluppo software|onoranze funebri|pompe funebri|immobilien|rechtsanwalt|versicherung|reiseburo|webdesign|softwareentwicklung|steuerberat|bestattung|nieruchomosci|adwokat|ubezpieczeni|biuro podrozy|projektowanie stron|pogrzebow|imobiliare|avocat|asigurari|agentie de turism|dezvoltare software|pompe funebre|недвижимост|адвокат|страхован|турагент|разработка сайтов|новости|курсы|dasinmaz emlak|huquq$|sigorta|turizm|sayt hazir|xeberler|kurslar|ko\'chmas mulk|advokat|sug\'urta|sayyohlik|yangiliklar'],
}
export type Alan = keyof typeof ALAN
const ALANLAR = Object.keys(ALAN) as Alan[]
export const alanAdiTr = (a: Alan) => ALAN[a][0]
const KOKLER = Object.fromEntries(ALANLAR.map((a) => [a, new RegExp(kokler(ALAN[a][1]), 'gu')])) as Record<Alan, RegExp>

/**
 * [ürünün kendi alanları, ürünü satın alması olağan diğer alanlar]. Listede olmayan alan ürüne yabancıdır:
 * ana işi yabancı alanda olan firma, ürünün adı sitesinde geçse de alıcı sayılmaz.
 */
export const UYGUN: Record<Grup, [Alan[], Alan[]]> = {
  iklim: [['iklim', 'isitma', 'sogutma'], ['tesisat', 'yapi', 'elektrik', 'gunes', 'su', 'makine', 'mutfak', 'proses', 'olcum']],
  filtre: [['iklim', 'su'], ['makine', 'proses', 'tesisat', 'metal', 'mutfak', 'sogutma', 'olcum', 'ambalaj']],
  isitma: [['isitma', 'tesisat'], ['iklim', 'su', 'yapi', 'gunes', 'elektrik', 'hirdavat']],
  pompa: [['su', 'tesisat'], ['isitma', 'iklim', 'tarim', 'gunes', 'proses', 'makine', 'yapi', 'hirdavat', 'olcum']],
  vana: [['tesisat', 'su'], ['isitma', 'iklim', 'sogutma', 'gunes', 'proses', 'makine', 'olcum', 'hirdavat', 'yapi', 'mutfak']],
  hava: [['makine'], ['hirdavat', 'oto', 'metal', 'plastik', 'proses', 'olcum', 'ambalaj', 'su', 'mutfak', 'yapi']],
  soguk: [['sogutma', 'iklim'], ['mutfak', 'proses', 'plastik', 'istif', 'makine', 'tarim', 'elektrik', 'su']],
  metal: [['metal', 'makine'], ['metalurji', 'hirdavat', 'istif', 'plastik', 'yapi']],
  plastik: [['plastik'], ['ambalaj', 'makine', 'metal', 'oto']],
  proses: [['proses', 'makine'], ['mutfak', 'ambalaj', 'plastik', 'su', 'tesisat', 'istif', 'gunes', 'tarim', 'yapi']],
  gida: [['mutfak', 'sogutma'], ['ambalaj', 'iklim', 'makine', 'proses', 'mobilya']],
  ambalaj: [['ambalaj'], ['mutfak', 'proses', 'makine', 'plastik', 'istif', 'tarim']],
  tasima: [['istif', 'vinc'], ['makine', 'metal', 'metalurji', 'yapi', 'proses', 'ambalaj', 'gunes', 'hirdavat']],
  elektrik: [['elektrik', 'gunes'], ['olcum', 'makine', 'yapi', 'iklim', 'isitma', 'hirdavat', 'su']],
  aktarma: [['makine'], ['istif', 'metal', 'hirdavat', 'elektrik', 'olcum', 'ambalaj', 'tarim', 'proses', 'mutfak']],
  yapi: [['yapi'], ['hirdavat', 'iklim', 'isitma', 'tesisat', 'metal', 'metalurji', 'mobilya', 'sogutma', 'elektrik']],
  boru: [['tesisat', 'su'], ['isitma', 'iklim', 'yapi', 'metalurji', 'metal', 'gunes', 'proses', 'tarim', 'hirdavat', 'makine', 'sogutma', 'mutfak']],
  baglanti: [['hirdavat'], ['metal', 'makine', 'metalurji', 'yapi', 'oto', 'tesisat', 'gunes']],
  tarim: [['tarim', 'su'], ['tesisat', 'makine', 'hirdavat']],
  olcum: [['olcum'], ['su', 'tesisat', 'isitma', 'iklim', 'sogutma', 'gunes', 'elektrik', 'proses', 'makine', 'mutfak']],
  mobilya: [['mobilya'], ['yapi', 'ev']],
}
// Aynı gruptaki bazı ürünlerin satıldığı yer farklıdır.
const URUNE_GORE: Record<string, [Alan[], Alan[]]> = {
  vinc: [['vinc', 'istif'], ['makine', 'metal', 'metalurji', 'yapi', 'gunes', 'proses']],
  forklift: [['istif', 'vinc'], ['makine', 'yapi', 'tarim', 'oto']],
  konveyor: [['istif', 'makine'], ['ambalaj', 'mutfak', 'proses', 'metal', 'tarim', 'yapi']], pnokonv: [['istif', 'proses', 'makine'], ['ambalaj', 'mutfak', 'plastik', 'iklim', 'yapi']],
  asansor: [['yapi', 'istif'], ['makine', 'elektrik', 'vinc']], evye: [['tesisat', 'mutfak', 'mobilya'], ['yapi', 'hirdavat', 'su']],
  basinckap: [['makine', 'proses', 'gunes'], ['tesisat', 'metal', 'su', 'isitma', 'hirdavat']], tank: [['proses', 'su', 'gunes'], ['tarim', 'metal', 'makine', 'mutfak', 'yapi', 'tesisat', 'metalurji']],
  sulama: [['tarim', 'su'], ['tesisat', 'hirdavat', 'yapi']],
}
export const uygunAlanlar = (grup: Grup, terim: string) => URUNE_GORE[terim] ?? UYGUN[grup]
const birlesik = (alanlar: Alan[]) => new RegExp(alanlar.map((a) => KOKLER[a].source).join('|'), 'u')
/** Ürün adının çevresinde aranan kalıplar: ürünün kendi alanı ve ona yabancı alanlar */
export function cevre(grup: Grup, terim: string) {
  const [kendi, komsu] = uygunAlanlar(grup, terim)
  return { kendi: birlesik(kendi), yabanci: birlesik(ALANLAR.filter((a) => !kendi.includes(a) && !komsu.includes(a))) }
}

export interface AnaIs { alan: Alan | null; tur: 'kendi' | 'komsu' | 'yabanci' | 'belirsiz'; kendi: number; alanlar: Alan[] }
/**
 * Her alan için sitede görülen FARKLI sözcükler sayılır; başlık, tanıtım ve menüde geçen üç kat değerlidir.
 */
export function anaIs(govde: string, vitrin: string, grup: Grup, terim: string): AnaIs {
  const [kendi, komsu] = uygunAlanlar(grup, terim)
  const puan = {} as Record<Alan, number>, cesit = {} as Record<Alan, number>
  for (const a of ALANLAR) {
    const kok = (m: string) => m.trim().slice(0, 6), hepsi = new Set<string>(), on = new Set<string>()
    for (const m of govde.matchAll(KOKLER[a])) { hepsi.add(kok(m[0])); if (hepsi.size > 30) break }
    for (const m of vitrin.matchAll(KOKLER[a])) { on.add(kok(m[0])); hepsi.add(kok(m[0])) }
    puan[a] = hepsi.size + 2 * on.size; cesit[a] = hepsi.size;
  }
  const enIyi = (l: Alan[]) => l.reduce<Alan>((x, a) => (puan[a] > puan[x] ? a : x), l[0])
  // Firma birkaç işi birlikte yapabilir: ana işinin en az yarısı kadar güçlü görülen alanlar da yazılır.
  const sirali = ALANLAR.filter((a) => cesit[a] >= 2).sort((a, b) => puan[b] - puan[a]), alanlar = sirali.filter((a) => puan[a] >= 3 && puan[a] * 2 >= puan[sirali[0]]).slice(0, 3)
  const k = enIyi(kendi), n = enIyi(komsu), y = enIyi(ALANLAR.filter((a) => !kendi.includes(a) && !komsu.includes(a)))
  const uygun = puan[k] >= puan[n] ? k : n
  if (cesit[y] >= 2 && puan[y] >= 3 && puan[y] > puan[uygun]) return { alan: y, tur: 'yabanci', kendi: cesit[k] >= 2 ? puan[k] : 0, alanlar }
  if (cesit[uygun] < 2) return { alan: null, tur: 'belirsiz', kendi: 0, alanlar: [] }
  return { alan: uygun, tur: uygun === k ? 'kendi' : 'komsu', kendi: cesit[k] >= 2 ? puan[k] : 0, alanlar }
}
/** Ürünün kullanım alanı: kataloğun kullanım ve alıcı yazısında adı geçen sektörlerin firma sitesindeki karşılığı */
const KULLANIM: [RegExp, string, string][] = [
  [/su\b|atık|arıtma|belediye|water/, 'su ve atık su', 'water|acqu|wasser|wody|wodn|wodoc|apa$|apei|canaliz|водоснаб|водоочист|воды|su techizat|su temiz|suv ta\'minot|suv tozala|sewage|abwasser'],
  [/gıda|içecek|süt|food|beverage|dairy/, 'gıda ve içecek', 'food|beverage|dairy|alimentar|enologic|lebensmittel|getranke|spozywcz|mleczarsk|bauturi|lactate|пищев|молочн|напитк|qida|icki|oziq-ovqat|sut mahsulot'],
  [/kimya|boya|ilaç|kozmetik|chemical|pharma/, 'kimya ve ilaç', 'chemical|pharma|chimic|farmaceutic|chemie|chemisch|chemiczn|farmac|химическ|фармац|kimya|kimyo'],
  [/enerji|petrol|gaz\b|doğalgaz|santral|buhar|oil|gas\b|power|steam/, 'enerji, petrol ve gaz', 'oil|gas$|energy|power plant|steam|petrol|energia|vapore|erdgas|energie|dampf|gaz|energet|abur$|нефт|газ|энерг|пар$|neft|qaz$|qazi|enerji|buxar|energiya'],
  [/ısıtma|soğutma|havalandırma|klima|hvac|heating|cooling|iklim/, 'ısıtma, soğutma ve havalandırma', 'hvac|heating|cooling|ventilation|riscaldament|climatizzaz|ventilaz|heizung|klima|luftung|ogrzewan|wentylac|incalzire|climatizare|ventilatie|отоплен|вентиляц|кондиционир|istilik|ventilyasiya|isitish'],
  [/bina|konut|otel|hastane|inşaat|yapı|building|hotel/, 'bina projeleri', 'building|residential|hotel|hospital|edifici|residenzial|ospedal|gebaude|wohnbau|krankenhaus|budynk|mieszkani|szpital|cladiri|rezidential|spital|здани|жил|гостиниц|больниц|bina$|binalar|yasayis|mehmanxana|xestexana|turar joy|mehmonxona'],
  [/sanayi|fabrika|endüstri|tesis|makine|imalat|industr|factory/, 'sanayi tesisleri', 'industr|factory|manufacturing plant|stabiliment|fabrik|przemysl|fabryk|uzina|промышлен|завод|производств|senaye|zavod|fabrik|sanoat|korxona'],
  [/tarım|sera|sulama|çiftlik|agricult|farm/, 'tarım ve sulama', 'agricult|irrigat|farm|agricol|irrigaz|landwirt|bewasser|rolnic|nawadnian|irigat|сельск|орошен|полив|teserrufat|suvarma|qishloq|sug\'or'],
  [/maden|çimento|mining|cement/, 'maden ve çimento', 'mining|cement|miniera|estrattiv|bergbau|zement|gornic|kopaln|minier|ciment|горнодоб|цемент|dag-meden|sement'],
  [/depo\b|depolama|lojistik|warehouse|logistic/, 'depo ve lojistik', 'warehous|logisti|magazzin|lager|magazyn|depozit|склад|логист|anbar|ombor'],
  [/otomotiv|automotive/, 'otomotiv sanayisi', 'automotive|automobilistic|automobil|motoryzac|auto$|автомобильн|avtomobil'],
]
const KULLANIMLAR = KULLANIM.map(([ara, ad, k]) => ({ ara, ad, k: new RegExp(kokler(k), 'u') }))
export function kullanimEsle(yazi: string, varsayilan: string, site: string) {
  const sec = (m: string) => KULLANIMLAR.filter((x) => x.ara.test(m.toLocaleLowerCase('tr')))
  const aranan = sec(yazi).length ? sec(yazi) : sec(varsayilan)
  return { aranan: aranan.map((x) => x.ad), gorulen: aranan.filter((x) => x.k.test(site)).map((x) => x.ad) }
}
/** Sözlükteki her kök, arandığı aksansız yazımla durmalıdır; test bunu denetler. */
export const kokListesi = () => ALANLAR.flatMap((a) => ALAN[a][1].split('|')).concat(KULLANIM.flatMap(([, , k]) => k.split('|'))).filter((k) => !k.includes('\\') && !k.includes('?')).map((k) => [k, duz(k)])
