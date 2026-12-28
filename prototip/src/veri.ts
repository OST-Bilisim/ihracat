// TÜM VERİLER ÖRNEKTİR. Firmalar kurgusaldır; ticaret rakamları gerçek istatistik değildir.
import type { EksenAdi, PazarVerisi, Rubrik } from './puan'

export type UrunId = string // örnekler: fan, esanjor, filtre
export interface Ozellik { id: string; ad: string; deger: string; sayfa: number | null }
export interface Model { ad: string; degerler: Record<string, string> }
export interface Urun {
  id: UrunId; katalog: string; sayfa: number; ad: string; hs: string; hsAd: string
  kullanim: string; ozellikler: Ozellik[]
  // Kendi kataloğundan okunanlarda:
  modeller?: Model[]; sayfalar?: number[]
  hsOneri?: boolean // kod katalogda yazmıyor, ürün türünden önerildi
  alici?: string // önerilen alıcı sektörleri ve firma profilleri
  elenen?: number // kendi kataloğunda PDF'te karşılığı bulunmadığı için yazılmayan değer sayısı
}

export const URUNLER: Urun[] = [
  {
    id: 'fan', katalog: 'santrifuj-fan-katalogu.pdf', sayfa: 6, ad: 'Endüstriyel santrifüj fan',
    hs: '8414.59', hsAd: 'Diğer fanlar',
    kullanim: 'Fabrika havalandırması, toz toplama ve proses havası. Tesis kuran firmalar ve havalandırma distribütörleri satın alır.',
    ozellikler: [
      { id: 'debi', ad: 'Hava debisi', deger: '1.500–45.000 m³/sa', sayfa: 3 },
      { id: 'basinc', ad: 'Toplam basınç', deger: '400–3.200 Pa', sayfa: 3 },
      { id: 'guc', ad: 'Motor gücü', deger: '1,5–55 kW', sayfa: 4 },
      { id: 'belge', ad: 'Belge', deger: 'CE', sayfa: 6 },
      { id: 'kapasite', ad: 'Aylık üretim', deger: '', sayfa: null },
    ],
  },
  {
    id: 'esanjor', katalog: 'plakali-esanjor-foyu.pdf', sayfa: 4, ad: 'Plakalı ısı eşanjörü',
    hs: '8419.50', hsAd: 'Isı değiştiriciler',
    kullanim: 'Isıtma, soğutma ve ısı geri kazanımı. Mekanik tesisat firmaları ve ısı ekipmanı distribütörleri satın alır.',
    ozellikler: [
      { id: 'guc', ad: 'Isıl kapasite', deger: '20–4.500 kW', sayfa: 2 },
      { id: 'basinc', ad: 'Çalışma basıncı', deger: 'En çok 16 bar', sayfa: 2 },
      { id: 'malzeme', ad: 'Plaka malzemesi', deger: 'AISI 316 paslanmaz', sayfa: 3 },
      { id: 'belge', ad: 'Belge', deger: 'CE', sayfa: 4 },
      { id: 'kapasite', ad: 'Aylık üretim', deger: '', sayfa: null },
    ],
  },
  {
    id: 'filtre', katalog: 'hava-filtreleri-2026.pdf', sayfa: 6, ad: 'Endüstriyel hava filtresi',
    hs: '8421.39', hsAd: 'Gaz filtreleme cihazları',
    kullanim: 'Klima santrali, boyahane ve toz toplama hatları. Bakım firmaları, filtre toptancıları ve tesisler satın alır.',
    ozellikler: [
      { id: 'sinif', ad: 'Filtre sınıfı', deger: 'ISO ePM10 – ePM1', sayfa: 3 },
      { id: 'debi', ad: 'Nominal debi', deger: '900–5.000 m³/sa', sayfa: 4 },
      { id: 'olcu', ad: 'Ölçü', deger: '592 × 592 mm ve özel ölçü', sayfa: 4 },
      { id: 'belge', ad: 'Test standardı', deger: 'ISO 16890', sayfa: 6 },
      { id: 'kapasite', ad: 'Aylık üretim', deger: '', sayfa: null },
    ],
  },
]

export interface Ulke { kod: string; ad: string; firmaVar: boolean; not: string }
export const ULKELER: Ulke[] = [
  { kod: 'IT', ad: 'İtalya', firmaVar: true, not: 'Güçlü yerel üretici rekabeti. CE belgesi ve İtalyanca teknik föy beklenir.' },
  { kod: 'AZ', ad: 'Azerbaycan', firmaVar: true, not: 'Türk ürünleri tanınıyor. Satış çoğunlukla distribütör ve proje firması üzerinden.' },
  { kod: 'DE', ad: 'Almanya', firmaVar: false, not: 'Büyük pazar. Reklam e-postası için alıcının önceden izni gerekir.' },
  { kod: 'PL', ad: 'Polonya', firmaVar: false, not: 'Sanayi yatırımları sürüyor. CE belgesi gerekir.' },
  { kod: 'RO', ad: 'Romanya', firmaVar: false, not: 'Karayoluyla erişim kolay. CE belgesi gerekir.' },
  { kod: 'AE', ad: 'Birleşik Arap Emirlikleri', firmaVar: false, not: 'Proje ağırlıklı pazar, yeniden ihracat merkezi.' },
  { kod: 'UZ', ad: 'Özbekistan', firmaVar: false, not: 'Büyüme serisi eksik olduğu için sıralamaya girmedi.' },
]

const p = (ithalat: number, buyume: number | null, pay: number): PazarVerisi => ({ ithalat, buyume, pay })
export const PAZAR: Record<UrunId, Record<string, PazarVerisi>> = {
  fan: { IT: p(420, 6, 5), AZ: p(38, 14, 31), DE: p(980, 2, 4), PL: p(310, 8, 4), RO: p(140, 9, 9), AE: p(205, 7, 6), UZ: p(44, null, 18) },
  esanjor: { IT: p(510, 5, 3), AZ: p(29, 11, 24), DE: p(1150, 3, 3), PL: p(290, 10, 5), RO: p(120, 7, 11), AE: p(160, 4, 5), UZ: p(52, null, 15) },
  filtre: { IT: p(610, 7, 2), AZ: p(21, 9, 27), DE: p(1420, 4, 2), PL: p(380, 9, 3), RO: p(130, 12, 8), AE: p(240, 8, 4), UZ: p(33, null, 12) },
}

export type Tur = 'Distribütör' | 'Proje firması' | 'Makine üreticisi (OEM)' | 'Toptancı' | 'Perakendeci' | 'Satıcı' | 'Rakip üretici' | 'Türü belirsiz'
export type Teknik = 'uyar' | 'kismen'
export interface Kanit { iddia: string; tur: 'Firma sitesi' | 'Resmî sicil' | 'Sektör rehberi' | 'İhale ilanı'; tarih: string; url?: string }
export interface UrunUyumu { puan: Rubrik; neden: string; teknik?: Record<string, [string, Teknik]>; eksenler?: Eksenler }
/** Ayrı ayrı verilen uygunluk puanları; 0.5.5'ten önce bulunan firmalarda ve ücretli araştırmada yoktur. */
export type Eksenler = Record<EksenAdi, { puan: Rubrik; aciklama: string[] }>
export interface Firma {
  id: string; ad: string; ulke: string; sehir: string; tur: Tur; rolPuan: Rubrik; ozet: string
  turler?: Tur[]; alanlar?: string[] // firmanın bütün kategorileri ve iş alanları
  guven: 'Yüksek' | 'Orta' | 'Düşük'
  sinyal: string | null; olcek: string | null; iletisim: 'Doğrulanmış kurumsal kanal' | 'Bilinmiyor' | 'Kısıtlı'
  urun: Record<UrunId, UrunUyumu>; kanit: Kanit[]
  // Yalnızca gerçek araştırmada dolar; firmanın sitesinde görülen genel bilgiler
  site?: string; eposta?: string | null; telefon?: string | null; iletisimSayfasi?: string | null
}

export const turleri = (f: Firma): Tur[] => (f.turler?.length ? f.turler : [f.tur])
export const turYaz = (f: Firma) => turleri(f).join(' ve ')

const u = (puan: Rubrik, neden: string, teknik?: UrunUyumu['teknik']): UrunUyumu => ({ puan, neden, teknik })

export const FIRMALAR: Firma[] = [
  {
    id: 'it1', ad: 'Esempio Ventilazione S.r.l.', ulke: 'IT', sehir: 'Bologna', tur: 'Distribütör', rolPuan: 100, guven: 'Yüksek',
    ozet: 'Sanayi tesislerine fan, kanal ve toz toplama ekipmanı satan teknik distribütör.',
    sinyal: null, olcek: '20–49 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: {
      fan: u(100, 'Kataloğunda endüstriyel santrifüj fan grubu var ve başka üreticilerin markalarını satıyor.', { debi: ['1.000–60.000 m³/sa', 'uyar'], basinc: ['5.000 Pa değerine kadar', 'uyar'], belge: ['CE zorunlu', 'uyar'] }),
      esanjor: u(25, 'Isı eşanjörü satışına dair bilgi yok, yalnızca havalandırma çalışıyor.'),
      filtre: u(75, 'Toz toplama hatları için filtre de satıyor, ancak ana ürün grubu değil.', { sinif: ['ePM10 ve ePM2,5', 'kismen'] }),
    },
    kanit: [
      { iddia: 'Endüstriyel fan ürün grubu ve temsil edilen markalar', tur: 'Firma sitesi', tarih: '2026-12-14' },
      { iddia: 'Şirket faal, faaliyet alanı ekipman ticareti', tur: 'Resmî sicil', tarih: '2026-12-10' },
    ],
  },
  {
    id: 'it2', ad: 'Prova Impianti S.p.A.', ulke: 'IT', sehir: 'Brescia', tur: 'Proje firması', rolPuan: 75, guven: 'Orta',
    ozet: 'Metal ve gıda fabrikalarına anahtar teslim havalandırma ve ısı geri kazanım tesisi kuruyor.',
    sinyal: 'Yeni tesis projesi için ekipman ihalesi ilanı', olcek: '50–249 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: {
      fan: u(75, 'Projelerinde santrifüj fan kullanıyor, ancak kendi kataloğu yok.', { debi: ['Projelerde 30.000 m³/sa', 'uyar'] }),
      esanjor: u(100, 'Isı geri kazanım projelerinde plakalı eşanjör kullandığını yazıyor.', { guc: ['Projelerde 1.200 kW', 'uyar'], malzeme: ['Paslanmaz plaka', 'uyar'] }),
      filtre: u(50, 'Filtre, kurduğu tesislerin küçük bir parçası.'),
    },
    kanit: [
      { iddia: 'Tamamlanan proje listesi ve kullanılan ekipman', tur: 'Firma sitesi', tarih: '2026-12-08' },
      { iddia: 'Ekipman alımı ihale duyurusu', tur: 'İhale ilanı', tarih: '2026-11-27' },
    ],
  },
  {
    id: 'it3', ad: 'Campione Aspirazione S.r.l.', ulke: 'IT', sehir: 'Vicenza', tur: 'Makine üreticisi (OEM)', rolPuan: 75, guven: 'Orta',
    ozet: 'Ahşap işleme makineleri için toz emiş üniteleri üretiyor, bileşenleri dışarıdan alıyor.',
    sinyal: null, olcek: null, iletisim: 'Bilinmiyor',
    urun: {
      fan: u(75, 'Emiş ünitelerinde santrifüj fan kullanıyor. Fanı kendisi üretmediğini belirtiyor.', { debi: ['2.000–12.000 m³/sa', 'uyar'], guc: ['En çok 15 kW', 'kismen'] }),
      esanjor: u(0, 'Ürünlerinde ısı eşanjörü bulunmuyor.'),
      filtre: u(100, 'Her emiş ünitesinde değişen filtre kullanıyor ve yedek filtre satıyor.', { olcu: ['592 × 592 mm', 'uyar'], debi: ['3.400 m³/sa', 'uyar'] }),
    },
    kanit: [{ iddia: 'Ürün föyleri ve bileşen listesi', tur: 'Firma sitesi', tarih: '2026-11-30' }],
  },
  {
    id: 'it4', ad: 'Modello Termotecnica S.r.l.', ulke: 'IT', sehir: 'Padova', tur: 'Distribütör', rolPuan: 100, guven: 'Orta',
    ozet: 'Isıtma ve soğutma tesisleri için ekipman distribütörü.',
    sinyal: null, olcek: '10–19 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: {
      fan: u(50, 'Fan satışı var, ancak sitede yalnızca konfor tipi küçük fanlar görünüyor.', { debi: ['En çok 3.000 m³/sa', 'kismen'] }),
      esanjor: u(100, 'Plakalı eşanjör ana ürün grubu, birden çok marka satıyor.', { basinc: ['10 ve 16 bar', 'uyar'], malzeme: ['AISI 304 ve 316', 'uyar'] }),
      filtre: u(25, 'Yalnızca su filtresi satıyor.'),
    },
    kanit: [{ iddia: 'Ürün grupları ve marka listesi', tur: 'Firma sitesi', tarih: '2026-12-02' }],
  },
  {
    id: 'it5', ad: 'Demo Filtri Italia S.r.l.', ulke: 'IT', sehir: 'Torino', tur: 'Toptancı', rolPuan: 100, guven: 'Yüksek',
    ozet: 'Klima santrali ve boyahane filtreleri toptancısı.',
    sinyal: null, olcek: '10–19 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: {
      fan: u(25, 'Yalnızca filtre ve aksesuar satıyor.'),
      esanjor: u(0, 'Isı ekipmanı satmıyor.'),
      filtre: u(100, 'Panel, torba ve kompakt filtre satıyor, özel ölçü kabul ediyor.', { sinif: ['ePM10 – ePM1', 'uyar'], olcu: ['592 × 592 mm ve özel', 'uyar'], belge: ['ISO 16890 isteniyor', 'uyar'] }),
    },
    kanit: [
      { iddia: 'Filtre kataloğu ve özel ölçü hizmeti', tur: 'Firma sitesi', tarih: '2026-12-16' },
      { iddia: 'Filtre toptancısı olarak kayıtlı', tur: 'Sektör rehberi', tarih: '2026-10-05' },
    ],
  },
  {
    id: 'it6', ad: 'Prova Forniture Industriali', ulke: 'IT', sehir: 'Napoli', tur: 'Distribütör', rolPuan: 100, guven: 'Düşük',
    ozet: 'Genel sanayi malzemesi tedarikçisi. Sitesinde ürün ayrıntısı az.',
    sinyal: null, olcek: null, iletisim: 'Bilinmiyor',
    urun: { fan: u(null, 'Sitede "havalandırma" başlığı var, ürün listesi yok.'), esanjor: u(null, 'Isı ekipmanı sattığına dair kaynak bulunamadı.'), filtre: u(50, 'Filtre başlığı ve birkaç panel filtre görseli var.') },
    kanit: [{ iddia: 'Genel ürün başlıkları', tur: 'Firma sitesi', tarih: '2026-04-19' }],
  },
  {
    id: 'it7', ad: 'Fittizia Ventilatori S.p.A.', ulke: 'IT', sehir: 'Milano', tur: 'Rakip üretici', rolPuan: 0, guven: 'Yüksek',
    ozet: 'Kendi fabrikasında endüstriyel fan ve filtre ünitesi üretiyor.',
    sinyal: null, olcek: '250+ çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: { fan: u(100, 'Aynı ürünü kendisi üretiyor.'), esanjor: u(25, 'Eşanjör üretmiyor.'), filtre: u(75, 'Filtre ünitelerini kendisi üretiyor.') },
    kanit: [{ iddia: 'Fabrika ve üretim hattı bilgisi', tur: 'Firma sitesi', tarih: '2026-12-11' }],
  },
  {
    id: 'it8', ad: 'Esempio Clima Casa', ulke: 'IT', sehir: 'Roma', tur: 'Perakendeci', rolPuan: 25, guven: 'Orta',
    ozet: 'Ev tipi klima satan ve kuran mağaza.',
    sinyal: null, olcek: '1–9 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: { fan: u(0, 'Yalnızca ev tipi klima satıyor.'), esanjor: u(0, 'Yalnızca ev tipi klima satıyor.'), filtre: u(25, 'Yalnızca ev tipi klima filtresi satıyor.') },
    kanit: [{ iddia: 'Mağaza ürün listesi', tur: 'Firma sitesi', tarih: '2026-11-21' }],
  },
  {
    id: 'az1', ad: 'Nümunə Havalandırma MMC', ulke: 'AZ', sehir: 'Bakü', tur: 'Distribütör', rolPuan: 100, guven: 'Orta',
    ozet: 'Havalandırma ekipmanı ithal edip tesisat firmalarına satıyor.',
    sinyal: null, olcek: '20–49 çalışan', iletisim: 'Doğrulanmış kurumsal kanal',
    urun: {
      fan: u(100, 'Santrifüj ve aksiyal fan satıyor, Türk markalarıyla çalıştığını yazıyor.', { debi: ['30.000 m³/sa değerine kadar', 'uyar'], belge: ['CE belgeli ürünler', 'uyar'] }),
      esanjor: u(50, 'Klima santrali içinde eşanjör satıyor, ayrı ürün olarak değil.'),
      filtre: u(75, 'Klima santrali filtreleri satıyor.', { olcu: ['592 × 592 mm', 'uyar'] }),
    },
    kanit: [{ iddia: 'Ürün grupları ve ithal edilen markalar', tur: 'Firma sitesi', tarih: '2026-12-05' }],
  },
  {
    id: 'az2', ad: 'Sınaq İqlim Sistemləri', ulke: 'AZ', sehir: 'Bakü', tur: 'Proje firması', rolPuan: 75, guven: 'Orta',
    ozet: 'Otel, hastane ve sanayi yapılarının mekanik tesisatını yapıyor.',
    sinyal: 'Hastane projesi için mekanik ekipman ihalesi ilanı', olcek: '50–249 çalışan', iletisim: 'Bilinmiyor',
    urun: {
      fan: u(50, 'Projelerinde fan kullanıyor. Endüstriyel tip kullanıp kullanmadığı belirsiz.'),
      esanjor: u(75, 'Isı merkezi projelerinde plakalı eşanjör kurmuş.', { guc: ['Projelerde 800 kW', 'uyar'] }),
      filtre: u(75, 'Hastane projelerinde yüksek sınıf filtre kullanıyor.', { sinif: ['ePM1', 'uyar'] }),
    },
    kanit: [
      { iddia: 'Referans projeler', tur: 'Firma sitesi', tarih: '2026-10-28' },
      { iddia: 'Mekanik ekipman ihale duyurusu', tur: 'İhale ilanı', tarih: '2026-12-01' },
    ],
  },
  {
    id: 'az3', ad: 'Model Sənaye Təchizat MMC', ulke: 'AZ', sehir: 'Sumqayıt', tur: 'Distribütör', rolPuan: 100, guven: 'Yüksek',
    ozet: 'Kimya ve metal fabrikalarına ekipman tedarik ediyor.',
    sinyal: null, olcek: '20–49 çalışan', iletisim: 'Kısıtlı',
    urun: {
      fan: u(75, 'Proses fanı tedarik ettiğini yazıyor, model ayrıntısı vermiyor.', { basinc: ['Yüksek basınçlı tip', 'kismen'] }),
      esanjor: u(100, 'Plakalı eşanjör ve yedek plaka satıyor.', { basinc: ['16 bar', 'uyar'], malzeme: ['AISI 316', 'uyar'] }),
      filtre: u(50, 'Filtre, yan ürün olarak görünüyor.'),
    },
    kanit: [
      { iddia: 'Tedarik edilen ekipman listesi', tur: 'Firma sitesi', tarih: '2026-12-09' },
      { iddia: 'Sanayi tedarikçisi olarak kayıtlı', tur: 'Sektör rehberi', tarih: '2026-09-17' },
    ],
  },
  {
    id: 'az4', ad: 'Nümunə Mühəndislik', ulke: 'AZ', sehir: 'Gence', tur: 'Proje firması', rolPuan: null, guven: 'Düşük',
    ozet: 'Mühendislik firması. Ekipmanı kendisinin satın alıp almadığı anlaşılamıyor.',
    sinyal: null, olcek: null, iletisim: 'Bilinmiyor',
    urun: { fan: u(75, 'Fabrika havalandırma projeleri var.'), esanjor: u(50, 'Bir ısı merkezi projesi görünüyor.'), filtre: u(50, 'Toz toplama projesinden söz ediyor.') },
    kanit: [{ iddia: 'Proje listesi', tur: 'Firma sitesi', tarih: '2026-03-12' }],
  },
  {
    id: 'az5', ad: 'Model Ventilyator Zavodu', ulke: 'AZ', sehir: 'Bakü', tur: 'Rakip üretici', rolPuan: 0, guven: 'Orta',
    ozet: 'Yerel fan ve havalandırma ekipmanı üreticisi.',
    sinyal: null, olcek: '50–249 çalışan', iletisim: 'Bilinmiyor',
    urun: { fan: u(100, 'Aynı ürünü kendisi üretiyor.'), esanjor: u(0, 'Eşanjör çalışmıyor.'), filtre: u(50, 'Kendi ünitelerine filtre üretiyor.') },
    kanit: [{ iddia: 'Üretim tesisi bilgisi', tur: 'Firma sitesi', tarih: '2026-08-22' }],
  },
]

export const ASAMALAR = ['Yeni', 'Uygun görüldü', 'İletişim kuruldu', 'Yanıt alındı', 'Görüşme', 'Teklif', 'Kazanıldı', 'Kaybedildi', 'İlgi yok', 'İletişim reddi'] as const
export type Asama = (typeof ASAMALAR)[number]
export const RET_NEDENLERI = ['Ürün uyuşmuyor', 'Rakip', 'Yanlış ülke', 'İletişim hatalı', 'Mükerrer'] as const

export const REHBER: { baslik: string; aciklama: string; ad: string; url: string }[] = [
  { baslik: 'Pazar ve ithalatçı bilgisi', aciklama: 'Ticaret Bakanlığının ücretsiz pazar önerisi ve ihracat bilgileri.', ad: 'Kolay İhracat Platformu', url: 'https://www.kolayihracat.gov.tr/giris' },
  { baslik: 'Devlet destekleri', aciklama: 'Fuar, tanıtım ve pazara giriş desteklerinin güncel listesi.', ad: 'Ticaret Bakanlığı ihracat destekleri', url: 'https://ticaret.gov.tr/destekler/ihracat-destekleri' },
  { baslik: 'AB’ye giriş koşulları', aciklama: 'Ürün koduna göre vergi, belge ve ürün kuralları.', ad: 'Access2Markets', url: 'https://trade.ec.europa.eu/access-to-markets/en/content/about-access2markets' },
  { baslik: 'Yaptırım kontrolü', aciklama: 'AB yaptırımları hakkında resmî bilgi ve listeler.', ad: 'AB yaptırım kaynakları', url: 'https://finance.ec.europa.eu/eu-and-world/sanctions-restrictive-measures/overview-sanctions-and-related-resources_en' },
]
