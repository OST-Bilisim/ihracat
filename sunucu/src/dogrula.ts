// Yapay zekânın yazdığı iletişim bilgisi ve kaynaklar, gerçekten açılan sayfalarla karşılaştırılır.
import { z } from 'zod'

const rubrik = z.literal([0, 25, 50, 75, 100]).nullable()
export const HamFirma = z.object({
  ad: z.string(), sehir: z.string().nullable(),
  tur: z.enum(['Distribütör', 'Proje firması', 'Makine üreticisi (OEM)', 'Toptancı', 'Perakendeci', 'Rakip üretici']),
  site: z.string().describe('Firmanın kendi web sitesinin adresi'),
  ozet: z.string().describe('Firmanın ne yaptığı, tek cümle'),
  urunPuani: rubrik, urunNedeni: z.string(), rolPuani: rubrik,
  teknik: z.array(z.object({ ozellik: z.string().describe('Ürünün özellik adı, verilen listedeki yazımla'), deger: z.string().describe('Firmada görülen değer'), uyum: z.enum(['uyar', 'kismen']) })),
  sinyal: z.string().nullable(), olcek: z.string().nullable(),
  eposta: z.string().nullable(), telefon: z.string().nullable(), iletisimSayfasi: z.string().nullable(),
  kanit: z.array(z.object({ iddia: z.string(), url: z.string(), tur: z.enum(['Firma sitesi', 'Resmî sicil', 'Sektör rehberi', 'İhale ilanı']) })),
})
export const HamListe = z.object({ firmalar: z.array(HamFirma) })
export type HamFirma = z.infer<typeof HamFirma>

export interface Gorulen { adresler: Set<string>; sayfalar: Map<string, string> }
export interface Eksen { puan: HamFirma['rolPuani']; aciklama: string[] } // null: sitesinden anlaşılmadı
/** Birbirinden ayrı üç uygunluk puanı; biri diğerinin zayıflığını örtmez. */
export interface Eksenler { sektor: Eksen; teknik: Eksen; rol: Eksen }
export interface Firma extends Omit<HamFirma, 'teknik' | 'kanit' | 'tur'> {
  tur: HamFirma['tur'] | 'Satıcı' | 'Türü belirsiz'
  guven: 'Yüksek' | 'Orta' | 'Düşük'
  // Ücretsiz araştırmada yazılır
  eksenler?: Eksenler; turler?: Firma['tur'][] // firmanın bütün kategorileri; `tur` ilkidir
  alanlar?: string[] // sitesinde görülen iş alanları, ana işi ilk sırada
  teknik: HamFirma['teknik']
  kanit: (Omit<HamFirma['kanit'][number], 'url'> & { url?: string; tarih: string })[]
}

function coz(adres: string): URL | null {
  try { const u = new URL(adres); return /^https?:$/.test(u.protocol) && !u.username ? u : null } catch { return null }
}
const alan = (u: URL) => u.hostname.replace(/^www\./, '')
export function anahtar(adres: string) {
  const u = coz(adres)
  return u ? alan(u) + u.pathname.replace(/\/+$/, '') + u.search : ''
}

const GENEL = new Set('info,sales,sale,office,contact,contacts,contatti,mail,email,vendite,commerciale,export,acquisti,ufficio,uffici,segreteria,amministrazione,marketing,service,support,procurement,purchasing,einkauf,vertrieb,kontakt,biuro,handel,comercial,vanzari,achizitii,hello,admin,general,sekretariat,zakupy,satis,ihracat,azienda,company,anfrage,buero,buro,zentrale,verkauf,firma,hurt,handlowy,sprzedaz,oferty,zamowienia,secretariat,birou,office,vanzare,ofis,satish,sotuv,zakaz,sbyt,inquiry,inquiries,enquiry,enquiries,trade,import,shop,sklep,negozio,ordini,preventivi,customerservice'.split(','))
export const genelKutu = (eposta: string) => eposta.split('@')[0].toLowerCase().split(/[._-]/).some((p) => GENEL.has(p.replace(/\d+$/, '')))
/** ad.soyad@ biçimindeki adres kişiye aittir; saklanmaz. */
export function kisisel(eposta: string) {
  const parcalar = eposta.split('@')[0].toLowerCase().split(/[._-]/)
  return parcalar.length > 1 && parcalar.every((p) => /^[a-z]+$/.test(p)) && !parcalar.some((p) => GENEL.has(p))
}

export function dogrula(ham: HamFirma[], g: Gorulen, tarih: string): Firma[] {
  const metinler = [...g.sayfalar.values()].map((m) => m.toLowerCase())
  const rakamlar = metinler.map((m) => m.replace(/[^\d\n]/g, ''))
  const alanlar = new Set([...g.adresler].map((a) => a.split(/[/?]/)[0]))
  const acilan = new Set([...g.sayfalar.keys()].map((a) => a.split(/[/?]/)[0]))
  const gorulenler = new Set<string>()

  return ham.flatMap((f) => {
    const site = coz(f.site)
    if (!site || !alanlar.has(alan(site)) || gorulenler.has(alan(site))) return []
    const kanit = f.kanit.filter((k) => g.adresler.has(anahtar(k.url))).map((k) => ({ ...k, tarih }))
    if (!kanit.length) return []
    gorulenler.add(alan(site))
    const eposta = f.eposta?.trim().toLowerCase() ?? ''
    const epostaVar = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(eposta) && !kisisel(eposta) && metinler.some((m) => m.includes(eposta))
    const no = f.telefon?.replace(/\D/g, '').slice(-7) ?? ''
    const telefonVar = no.length === 7 && rakamlar.some((m) => m.includes(no))
    const sayfa = f.iletisimSayfasi && g.adresler.has(anahtar(f.iletisimSayfasi)) ? f.iletisimSayfasi : null
    const siteOkundu = acilan.has(alan(site))
    return [{
      ...f, site: site.origin, kanit,
      eposta: epostaVar ? eposta : null, telefon: telefonVar ? f.telefon : null, iletisimSayfasi: sayfa,
      guven: siteOkundu ? (kanit.length > 1 ? 'Yüksek' : 'Orta') : 'Düşük',
    }]
  })
}
