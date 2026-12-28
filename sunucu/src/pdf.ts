import { getDocumentProxy, getResolvedPDFJS } from 'unpdf'

export interface Hucre { x: number; son: number; metin: string }
/** y yukarıdan aşağı artar; boy yazı yüksekliğidir. */
export interface Satir { y: number; boy: number; hucreler: Hucre[] }
export interface Sayfa { metin: string; satirlar: Satir[] }

type PdfSayfasi = Awaited<ReturnType<Awaited<ReturnType<typeof getDocumentProxy>>['getPage']>>
interface Yazi { str: string; transform: number[]; width: number; height: number }
type Matris = number[]
type Kutu = [number, number, number, number]
const carp = (a: Matris, b: Matris): Matris => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
const nokta = (m: Matris, x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
function kes(k: Kutu, m: Matris, b: ArrayLike<number>): Kutu {
  const n = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => nokta(m, x, y)), x = n.map((p) => p[0]), y = n.map((p) => p[1])
  return [Math.max(k[0], Math.min(...x)), Math.max(k[1], Math.min(...y)), Math.min(k[2], Math.max(...x)), Math.min(k[3], Math.max(...y))]
}

/** Yazılar üst üste biniyor mu? Yeniden tasarlanan kataloglarda eski sayfa, görünmeyen bir katman olarak içeride kalabilir. */
function binen(yazilar: Yazi[]) {
  for (const [i, a] of yazilar.entries()) for (const b of yazilar.slice(i + 1)) {
    const en = Math.min(a.transform[4] + a.width, b.transform[4] + b.width) - Math.max(a.transform[4], b.transform[4])
    if (Math.abs(a.transform[5] - b.transform[5]) < Math.min(a.height, b.height) * 0.6 && en > Math.min(a.height, b.height) * 0.5) return true
  }
  return false
}

/** Kırpma alanının dışında kaldığı için sayfada görünmeyen yazıları ayıklar. Çizim komutları ile yazılar aynı sıradadır; harf harf eşlenir. */
async function gorunenler(sayfa: PdfSayfasi, yazilar: Yazi[]): Promise<Yazi[]> {
  const { OPS } = await getResolvedPDFJS(), { fnArray, argsArray } = await sayfa.getOperatorList()
  let durum = { m: [1, 0, 0, 1, 0, 0] as Matris, kutu: [...sayfa.view] as Kutu }, metin: Matris = [1, 0, 0, 1, 0, 0], satirBasi = 0, kirp = false
  const yigin: (typeof durum)[] = [], harfler: { h: string; var: boolean }[] = []
  for (const [i, f] of fnArray.entries()) {
    const a = argsArray[i]
    if (f === OPS.save || f === OPS.beginGroup) yigin.push({ ...durum })
    else if (f === OPS.restore || f === OPS.endGroup || f === OPS.paintFormXObjectEnd) durum = yigin.pop() ?? durum
    else if (f === OPS.transform) durum.m = carp(durum.m, Array.from(a as number[]))
    else if (f === OPS.paintFormXObjectBegin) {
      yigin.push({ ...durum })
      if (a[0]) durum.m = carp(durum.m, Array.from(a[0] as number[]))
      if (a[1]) durum.kutu = kes(durum.kutu, durum.m, a[1])
    } else if (f === OPS.clip || f === OPS.eoClip) kirp = true
    else if (f === OPS.constructPath) { if (kirp && a[2]) durum.kutu = kes(durum.kutu, durum.m, a[2]); kirp = false }
    else if (f === OPS.beginText) { metin = [1, 0, 0, 1, 0, 0]; satirBasi = 0 }
    else if (f === OPS.setTextMatrix) { metin = Array.from((a[0]?.length ? a[0] : a) as number[]); satirBasi = 0 }
    else if (f === OPS.moveText || f === OPS.setLeadingMoveText) metin = carp(metin, [1, 0, 0, 1, a[0], a[1]])
    else if (f === OPS.setLeading) satirBasi = a[0]
    else if (f === OPS.nextLine) metin = carp(metin, [1, 0, 0, 1, 0, satirBasi])
    else if (f === OPS.showText) {
      const [x, y] = nokta(carp(durum.m, metin), 0, 0), k = durum.kutu, varMi = x > k[0] - 2 && x < k[2] + 2 && y > k[1] - 2 && y < k[3] + 2
      for (const g of a[0]) if (g?.unicode) for (const h of g.unicode.normalize('NFKC')) if (h.trim()) harfler.push({ h, var: varMi })
    }
  }
  let i = 0
  const kalan: Yazi[] = []
  for (const y of yazilar) {
    let gorunur = 0, toplam = 0
    for (const h of y.str.normalize('NFKC')) {
      if (!h.trim()) continue
      let j = i; while (j < harfler.length && j < i + 60 && harfler[j].h !== h) j++
      if (harfler[j]?.h !== h) return yazilar // eşleşme koptu; hiçbir şey ayıklanmaz
      toplam++; if (harfler[j].var) gorunur++
      i = j + 1
    }
    if (gorunur * 2 >= toplam) kalan.push(y)
  }
  // Hepsi ya da neredeyse hepsi elendiyse yerler yanlış hesaplanmıştır.
  return kalan.length >= yazilar.length * 0.1 ? kalan : yazilar
}

const temiz = (m: string) => m.replace(/\s+/g, ' ').trim()

/** PDF'in yazısını sayfa sayfa, tablo hücrelerinin yeriyle birlikte çıkarır. Dizi sırası sayfa numarasıdır. */
export async function pdfOku(pdf: Uint8Array): Promise<Sayfa[]> {
  const belge = await getDocumentProxy(new Uint8Array(pdf), { verbosity: 0 })
  try {
    const sayfalar: Sayfa[] = []
    for (let n = 1; n <= belge.numPages; n++) {
      const sayfa = await belge.getPage(n), ust = sayfa.view[3]
      const ham: { y: number; boy: number; parca: Hucre[] }[] = []
      let yazilar = (await sayfa.getTextContent()).items.filter((o): o is typeof o & Yazi => 'str' in o && Boolean(o.str.trim())) as Yazi[]
      if (binen(yazilar)) yazilar = await gorunenler(sayfa, yazilar)
      for (const o of yazilar) {
        const [x, y] = [o.transform[4], ust - o.transform[5]], boy = o.height || 10
        let satir = ham.find((s) => Math.abs(s.y - y) < Math.max(2, boy * 0.45))
        if (!satir) ham.push(satir = { y, boy, parca: [] })
        satir.boy = Math.max(satir.boy, boy)
        // Tek parça gelen "Debi ........ 500 m³/h" veya geniş boşluklu yazı hücrelere bölünür.
        let bas = 0
        for (const p of o.str.split(/(\s{3,}|\s?\.{4,}\s?|\t+)/)) {
          if (p.trim() && !/^[\s.]+$/.test(p)) satir.parca.push({ x: x + (bas / o.str.length) * o.width, son: x + ((bas + p.length) / o.str.length) * o.width, metin: p })
          bas += p.length
        }
      }
      const satirlar = ham.sort((a, b) => a.y - b.y).map(({ y, boy, parca }): Satir => {
        const hucreler: Hucre[] = []
        for (const p of parca.sort((a, b) => a.x - b.x)) {
          const son = hucreler.at(-1), bosluk = son ? p.x - son.son : 0
          if (!son || bosluk > boy * 0.75) hucreler.push({ ...p })
          else { son.metin += (bosluk > boy * 0.1 ? ' ' : '') + p.metin; son.son = Math.max(son.son, p.son) }
        }
        return { y, boy, hucreler: hucreler.map((h) => ({ ...h, metin: temiz(h.metin) })) }
      })
      sayfalar.push({ satirlar, metin: satirlar.map((s) => s.hucreler.map((h) => h.metin).join(' | ')).join('\n') })
      sayfa.cleanup()
    }
    return sayfalar
  } finally { await belge.loadingTask.destroy() }
}
