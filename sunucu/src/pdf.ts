import { getDocumentProxy } from 'unpdf'

/** PDF'in yazısını sayfa sayfa, tablo satırları bozulmadan çıkarır. Dizi sırası sayfa numarasıdır. */
export async function pdfMetni(pdf: Uint8Array): Promise<string[]> {
  const belge = await getDocumentProxy(new Uint8Array(pdf), { verbosity: 0 })
  try {
    const sayfalar: string[] = []
    for (let n = 1; n <= belge.numPages; n++) {
      const sayfa = await belge.getPage(n)
      const satirlar: { y: number; parca: { x: number; son: number; metin: string }[] }[] = []
      for (const o of (await sayfa.getTextContent()).items) {
        if (!('str' in o) || !o.str.trim()) continue
        const [x, y] = [o.transform[4], o.transform[5]], pay = Math.max(2, o.height * 0.5)
        let satir = satirlar.find((s) => Math.abs(s.y - y) < pay)
        if (!satir) satirlar.push(satir = { y, parca: [] })
        satir.parca.push({ x, son: x + o.width, metin: o.str })
      }
      sayfalar.push(satirlar.sort((a, b) => b.y - a.y).map((s) => s.parca.sort((a, b) => a.x - b.x)
        .reduce((m, p, i, d) => m + (i ? (p.x - d[i - 1].son > 8 ? ' | ' : p.x - d[i - 1].son > 1 ? ' ' : '') : '') + p.metin, '').replace(/\s+/g, ' ').trim()).join('\n'))
      sayfa.cleanup()
    }
    return sayfalar
  } finally { await belge.loadingTask.destroy() }
}
