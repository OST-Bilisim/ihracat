// Paketler, fiyatlar ve süre hesabı. Ön sitedeki paket yazısı ayrıdır (tanitim/index.html); burada değişen orada da değişmeli.
export type PaketId = 'deneme' | 'basic' | 'plus' | 'premium'
export type Donem = 'ay' | 'yil'
export interface Sinir { katalog: number; arastirma: number; kisi: number }

export const KDV = 20
export const PAKETLER: Record<PaketId, { ad: string; soz: string; ay?: number; yil?: number; satista: boolean; maddeler: string[] }> = {
  deneme: { ad: 'Ücretsiz deneme', soz: 'Bir ürün ve bir ülke ile deneyin', satista: false, maddeler: [] },
  basic: { ad: 'Basic', soz: 'Kendin keşfet', ay: 2990, yil: 29900, satista: true, maddeler: ['Ürün ve teknik değerlerin kontrolü', 'Kaynağı gösterilen firma karnesi', 'Satış takibi, not ve hatırlatma'] },
  // Pazar ve rakip analizi ile raporlar çalışınca true yapılır.
  plus: { ad: 'Plus', soz: 'Pazarını büyüt', ay: 6990, yil: 69900, satista: false, maddeler: ['Basic’teki her şey', 'Gelişmiş ülke ve pazar analizi', 'Rakip ve alıcı grubu analizi', 'Raporlama ve dışa aktarma', 'Ekip üyeleri ve yetkiler'] },
  premium: { ad: 'Premium', soz: 'Birlikte büyüyelim', ay: 45000, satista: false, maddeler: ['Plus’taki her şey', 'Uzmanla pazar ve alıcı seçimi', 'Firmaların insan kontrolü', 'İletişim ve görüşme takibi'] },
}
/** Başlangıç değerleri; yönetim panelinden değişir. Denemede toplam, diğerlerinde aylıktır. */
export const SINIRLAR: Record<PaketId, Sinir> = {
  deneme: { katalog: 1, arastirma: 1, kisi: 1 },
  basic: { katalog: 5, arastirma: 10, kisi: 1 },
  plus: { katalog: 20, arastirma: 40, kisi: 5 },
  premium: { katalog: 50, arastirma: 100, kisi: 10 },
}
export const paketMi = (p: unknown): p is PaketId => typeof p === 'string' && Object.hasOwn(PAKETLER, p)

/** Ay ekler; ayın son günü taşmaz (31 Ocak + 1 ay = 28 Şubat). */
export function ayEkle(t: number, ay: number) {
  const d = new Date(t), gun = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + ay)
  d.setUTCDate(Math.min(gun, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()))
  return d.getTime()
}
/** İçinde bulunulan kullanım ayı. Yıllık pakette de sınırlar her ay yenilenir. */
export function pencere(baslangic: number, simdi: number) {
  let n = 0
  while (ayEkle(baslangic, n + 1) <= simdi) n++
  return { bas: ayEkle(baslangic, n), son: ayEkle(baslangic, n + 1) }
}
/** Kuruş olarak tutar. İndirim yalnızca aylık alımda uygulanır. */
export function tutar(paket: PaketId, donem: Donem, yuzde = 0) {
  const liste = PAKETLER[paket][donem]
  if (!liste) throw new Error('Bu paketin fiyatı yok.')
  const net = Math.round(liste * 100 * (donem === 'ay' ? 100 - yuzde : 100) / 100), kdv = Math.round(net * KDV / 100)
  return { net, kdv, toplam: net + kdv }
}
