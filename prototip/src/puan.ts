// V0.2 brifi, bölüm 5: puanlar yapay zekâyla değil, sabit kurallarla hesaplanır.

export type Rubrik = 0 | 25 | 50 | 75 | 100 | null // null: kanıt yok
export type Bant = 'yuksek' | 'orta' | 'incelenmeli' | 'yetersiz' | 'liste-disi'

export function uyum(urun: Rubrik, rol: Rubrik): { puan: number | null; bant: Bant } {
  // Ölçütlerden biri açıkça uyumsuzsa diğeri bunu telafi edemez.
  // V0.2'ye önerilen ek kural: aynı ürünü üreten rakip (100, 0) listeye girmez.
  if ((urun !== null && urun < 50) || (rol !== null && rol < 50)) return { puan: null, bant: 'liste-disi' }
  if (urun === null || rol === null) return { puan: null, bant: 'yetersiz' }
  const puan = 0.65 * urun + 0.35 * rol
  return { puan, bant: puan >= 80 ? 'yuksek' : puan >= 60 ? 'orta' : 'incelenmeli' }
}

export const EKSENLER = [['sektor', 'Sektörel uyum'], ['teknik', 'Teknik ürün uyumu'], ['rol', 'Satın alma rolü']] as const
export type EksenAdi = (typeof EKSENLER)[number][0]
/** Üç ayrı puanda genel uyumu en zayıf olan belirler; güçlü bir puan zayıf olanı örtmez. */
export function ucluUyum(p: Record<EksenAdi, Rubrik>): { puan: number | null; bant: Bant } {
  const bilinen: number[] = EKSENLER.map(([e]) => p[e]).filter((x) => x !== null), puan = bilinen.length === 3 ? Math.round(bilinen.reduce((a, b) => a + b, 0) / 3) : null
  if (bilinen.some((x) => x === 0)) return { puan: null, bant: 'liste-disi' }
  if (bilinen.length < 2) return { puan, bant: 'yetersiz' }
  const enAz = Math.min(...bilinen)
  return { puan, bant: bilinen.length < 3 || enAz < 50 ? 'incelenmeli' : enAz < 75 ? 'orta' : 'yuksek' }
}
export const puanAdi = (p: Rubrik) => (p === null ? 'Bilinmiyor' : p === 100 ? 'Güçlü' : p === 75 ? 'İyi' : p === 50 ? 'Orta' : p === 25 ? 'Zayıf' : 'Uygun değil')

export interface PazarVerisi {
  ithalat: number | null // milyon USD
  buyume: number | null // yıllık %
  pay: number | null // Türkiye'nin tedarik payı, %
}
export interface PazarPuani { hacim: number; buyume: number; pay: number; toplam: number }

function olcekle(v: number, hepsi: number[]) {
  const min = Math.min(...hepsi), max = Math.max(...hepsi)
  return max === min ? 50 : (100 * (v - min)) / (max - min)
}

/** Ölçüt eksikse ağırlık yeniden dağıtılmaz; ülke puan almaz (null). */
export function pazarPuanlari(veri: PazarVerisi[]): (PazarPuani | null)[] {
  const tam = (v: PazarVerisi) => v.ithalat !== null && v.buyume !== null && v.pay !== null
  const kume = veri.filter(tam)
  const log = (v: PazarVerisi) => Math.log(1 + v.ithalat!)
  return veri.map((v) => {
    if (!tam(v)) return null
    const hacim = olcekle(log(v), kume.map(log))
    const buyume = olcekle(v.buyume!, kume.map((k) => k.buyume!))
    const pay = olcekle(v.pay!, kume.map((k) => k.pay!))
    return { hacim, buyume, pay, toplam: 0.4 * hacim + 0.35 * buyume + 0.25 * pay }
  })
}
