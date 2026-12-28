import { strToU8, zipSync } from 'fflate'

export type Hucre = string | number | null
export interface Sayfa { ad: string; satirlar: Hucre[][] }

/** Türkçe Excel'in doğrudan açtığı biçim: noktalı virgül, ondalık virgül, BOM. */
export function csv(satirlar: Hucre[][]) {
  // =, +, -, @ ile başlayan metin tablo programlarında formül sayılmasın.
  const h = (v: Hucre) => (v === null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`)
  return '\ufeff' + satirlar.map((s) => s.map(h).join(';')).join('\r\n')
}

const xml = (m: string) => m.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const sutun = (i: number): string => (i > 25 ? sutun(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))
const BAS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org'

/** Excel dosyası. İlk satır kalın başlıktır ve sabitlenir. */
export function xlsx(sayfalar: Sayfa[]): Uint8Array {
  const ad = (s: Sayfa) => xml(s.ad.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))
  const sayfaXml = ({ satirlar }: Sayfa) => {
    const en = satirlar[0].map((_, i) => Math.min(60, Math.max(10, ...satirlar.map((s) => String(s[i] ?? '').length + 2))))
    return `${BAS}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${en.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols><sheetData>${
      satirlar.map((s, y) => `<row r="${y + 1}">${s.map((v, x) => {
        const yer = `r="${sutun(x)}${y + 1}"${y ? '' : ' s="1"'}`
        return v === null || v === '' ? '' : typeof v === 'number' ? `<c ${yer}><v>${v}</v></c>` : `<c ${yer} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`
      }).join('')}</row>`).join('')}</sheetData></worksheet>`
  }
  const d: Record<string, string> = {
    '[Content_Types].xml': `${BAS}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${BAS}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${BAS}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sayfalar.map((s, i) => `<sheet name="${ad(s)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${BAS}<Relationships xmlns="${NS}/package/2006/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${BAS}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
  }
  sayfalar.forEach((s, i) => { d[`xl/worksheets/sheet${i + 1}.xml`] = sayfaXml(s) })
  return zipSync(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, strToU8(v)])))
}

export function indir(ad: string, icerik: string | Uint8Array, tur: string) {
  const url = URL.createObjectURL(new Blob([icerik as BlobPart], { type: tur })), a = document.createElement('a')
  a.href = url; a.download = ad; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
