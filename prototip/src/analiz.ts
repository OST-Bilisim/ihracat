// Plus analizleri. Bütün sayılar CEPII BACI kaydından sabit kurallarla hesaplanır; kayıtta olmayan değer null kalır.
export type UlkeKaydi = [(number | null)[], number[], number | null, number | null, [string, number, number, number | null][]]
/** Sunucunun `GET /api/pazar` yanıtı; alanlar `sunucu/src/pazar.ts` içinde anlatılır. Tutarlar bin ABD doları. */
export interface PazarKaydi { hs: string; surum: string; revizyon: string; yillar: number[]; d: number[]; t: number[]; u: Record<string, UlkeKaydi> }

export const KAYNAK = { ad: 'CEPII BACI', url: 'https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37', lisans: 'Etalab Open Licence 2.0' }
export const PUAN_ALTSINIR = 1000 // bin $; bundan küçük pazarda büyüme oranı yanıltıcıdır

const bolge = new Intl.DisplayNames('tr', { type: 'region' })
export const ulkeAdi = (kod: string) => { try { return bolge.of(kod) ?? kod } catch { return kod } }
const sayi = (v: number, hane: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: hane, minimumFractionDigits: 0 })
export const para = (bin: number) => (bin >= 1e6 ? `${sayi(bin / 1e6, 1)} milyar $` : bin >= 1000 ? `${sayi(bin / 1000, bin < 1e4 ? 1 : 0)} milyon $` : `${sayi(bin, 0)} bin $`)
export const yuzde = (v: number) => v > 0 && v < 0.05 ? '%0,1’den az' : `%${sayi(v, Math.abs(v) < 10 ? 1 : 0)}`
export const birim = (v: number) => `${sayi(v, v < 100 ? 2 : 0)} $/kg`

/** Yıllık bileşik büyüme, %. İlk ya da son yıl yoksa hesaplanmaz. */
export function buyume(seri: (number | null)[]) {
  const ilk = seri[0], son = seri.at(-1)
  return ilk && son ? (Math.pow(son / ilk, 1 / (seri.length - 1)) - 1) * 100 : null
}
export interface Satir {
  kod: string; ithalat: number; buyume: number | null; tr: number; pay: number; trBuyume: number | null
  fiyat: number | null; trFiyat: number | null; ilk3: number; lider: string | null; puan: number | null
}
/** 0–100: değerin, puanlanan ülkeler içindeki sırası. Tek bir uç değer diğer ülkeleri ezmez. */
function sirala(v: number, hepsi: number[]) {
  if (hepsi.length < 2) return 50
  const alt = hepsi.filter((x) => x < v).length, esit = hepsi.filter((x) => x === v).length - 1
  return (100 * (alt + esit / 2)) / (hepsi.length - 1)
}
/** Ülkeler, puanı yüksek olan önce. Ağırlıklar V0.2 brifindeki gibi: hacim %40, büyüme %35, Türkiye'nin payı %25. */
export function satirlar(r: PazarKaydi): Satir[] {
  const liste = Object.entries(r.u).map(([kod, [toplam, tr, fiyat, trFiyat, ted]]): Satir => {
    const ithalat = toplam.at(-1)!, t = tr.at(-1)!
    return {
      kod, ithalat, buyume: buyume(toplam), tr: t, pay: ithalat ? (100 * t) / ithalat : 0, trBuyume: buyume(tr), fiyat, trFiyat,
      ilk3: ithalat ? (100 * ted.slice(0, 3).reduce((a, x) => a + x[1], 0)) / ithalat : 0, lider: ted[0]?.[0] ?? null, puan: null,
    }
  })
  const kume = liste.filter((s) => s.ithalat >= PUAN_ALTSINIR && s.buyume !== null)
  const [h, b, p] = [kume.map((s) => s.ithalat), kume.map((s) => s.buyume!), kume.map((s) => s.pay)]
  for (const s of kume) s.puan = Math.round(0.4 * sirala(s.ithalat, h) + 0.35 * sirala(s.buyume!, b) + 0.25 * sirala(s.pay, p))
  return liste.sort((x, y) => (y.puan ?? -1) - (x.puan ?? -1) || y.ithalat - x.ithalat)
}

export interface Tedarikci { kod: string; tutar: number; pay: number; payDegisimi: number | null; fiyat: number | null }
export function tedarikciler(r: PazarKaydi, kod: string): Tedarikci[] {
  const [toplam, , , , ted] = r.u[kod], ilk = toplam[0], son = toplam.at(-1)!
  return ted.map(([k, v, eski, fiyat]) => ({ kod: k, tutar: v, pay: (100 * v) / son, payDegisimi: ilk ? (100 * v) / son - (100 * eski) / ilk : null, fiyat }))
}

/** Sayılardan çıkan kısa yorumlar. Eşikler sabittir; veri yoksa cümle yazılmaz. */
export function yorumlar(r: PazarKaydi, s: Satir): string[] {
  const y = `${r.yillar[0]}–${r.yillar.at(-1)}`, ad = ulkeAdi(s.kod), c: string[] = [], dunya = buyume(r.d)
  if (s.buyume !== null && dunya !== null) {
    const fark = s.buyume - dunya
    c.push(`İthalat ${y} arasında yılda ortalama ${yuzde(s.buyume)} değişti; dünya ortalaması ${yuzde(dunya)}. ${fark > 2 ? 'Pazar dünyadan hızlı büyüyor.' : fark < -2 ? 'Pazar dünyanın gerisinde kalıyor.' : 'Pazar dünya ile aynı hızda.'}`)
  }
  if (s.tr === 0) c.push(`Türkiye’den ${r.yillar.at(-1)} yılında kayıtlı satış yok. Pazarda Türk malı tanınmıyor olabilir.`)
  else c.push(`Türkiye’nin satışı ${para(s.tr)}, pazardaki payı ${yuzde(s.pay)}.${s.trBuyume !== null && s.buyume !== null ? (s.trBuyume > s.buyume + 2 ? ' Türkiye’nin satışı pazardan hızlı artıyor.' : s.trBuyume < s.buyume - 2 ? ' Türkiye pazar payı kaybediyor.' : ' Türkiye payını koruyor.') : ''}`)
  if (s.lider) c.push(`İlk üç tedarikçi pazarın ${yuzde(s.ilk3)} kadarını elinde tutuyor; en büyüğü ${ulkeAdi(s.lider)}. ${s.ilk3 >= 75 ? 'Pazar az sayıda ülkeye bağlı.' : s.ilk3 < 50 ? 'Alım birçok ülkeye dağılmış.' : ''}`.trim())
  if (s.fiyat !== null && s.trFiyat !== null) {
    const f = (100 * s.trFiyat) / s.fiyat - 100
    c.push(`${ad} bu ürüne ortalama ${birim(s.fiyat)} ödüyor, Türk malına ${birim(s.trFiyat)}. ${Math.abs(f) < 5 ? 'Fark küçük.' : `Türk malı ortalamadan ${yuzde(Math.abs(f))} ${f < 0 ? 'ucuz' : 'pahalı'}.`}`)
  }
  return c
}

export interface FirmaOzeti { turler: string[]; sehir: string; uygun: boolean; iletisim: boolean; takipte: boolean }
export interface Segment { tur: string; firma: number; uygun: number; iletisim: number; takipte: number; sehirler: [string, number][] }
/** Bulunan firmaları alıcı türüne göre toplar; birkaç kategorisi olan firma her birinde sayılır, uygun aday sayısı yüksek olan önce. */
export function segmentler(firmalar: FirmaOzeti[]): Segment[] {
  return [...Map.groupBy(firmalar.flatMap((f) => f.turler.map((tur) => ({ ...f, tur }))), (f) => f.tur)].map(([tur, l]) => ({
    tur, firma: l.length, uygun: l.filter((f) => f.uygun).length, iletisim: l.filter((f) => f.iletisim).length, takipte: l.filter((f) => f.takipte).length,
    sehirler: [...Map.groupBy(l.filter((f) => f.sehir !== 'Şehir bilinmiyor'), (f) => f.sehir)].map(([s, x]) => [s, x.length] as [string, number]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, 3),
  })).sort((a, b) => b.uygun - a.uygun || b.firma - a.firma)
}
