import { expect, test } from 'vitest'
import { buyume, satirlar, segmentler, tedarikciler, yorumlar, type PazarKaydi } from './analiz'
import { csv, xlsx } from './disaAktar'
import { strFromU8, unzipSync } from 'fflate'

const r: PazarKaydi = {
  hs: '841459', surum: '202601', revizyon: '2017', yillar: [2020, 2021, 2022], d: [1e6, 1.1e6, 1.21e6], t: [100, 100, 100],
  u: {
    DE: [[100000, 100000, 100000], [1000, 1000, 1000], 10, 8, [['CN', 60000, 40000, 5], ['IT', 20000, 30000, null], ['TR', 1000, 1000, 8]]],
    IT: [[50000, 60000, 72000], [5000, 6000, 10000], 10, null, [['TR', 10000, 5000, null]]],
    AZ: [[null, 500, 900], [0, 0, 0], null, null, []],
    PL: [[1000, 1000, 4000], [0, 0, 0], null, null, [['CN', 4000, 0, 3]]],
  },
}
test('büyüme eksik yılda hesaplanmaz', () => {
  expect(buyume([100, null, 121])).toBeCloseTo(10)
  expect(buyume([null, 1, 2])).toBeNull(); expect(buyume([0, 1, 2])).toBeNull()
})
test('küçük ya da eksik verili ülke puan almaz ve sona düşer', () => {
  const s = satirlar(r)
  expect(s.at(-1)).toMatchObject({ kod: 'AZ', puan: null })
  expect(s.map((x) => [x.kod, x.puan])).toEqual([['IT', 63], ['DE', 53], ['PL', 35], ['AZ', null]])
})
test('tedarikçi payı ve değişimi', () => {
  expect(tedarikciler(r, 'DE')[0]).toMatchObject({ kod: 'CN', pay: 60, payDegisimi: 20 })
})
test('yorum, olmayan veri için cümle yazmaz', () => {
  const s = satirlar(r), bul = (k: string) => yorumlar(r, s.find((x) => x.kod === k)!).join(' ')
  expect(bul('AZ')).not.toMatch(/ödüyor|arasında|tedarikçi/)
  expect(bul('AZ')).toContain('kayıtlı satış yok')
  expect(bul('DE')).toContain('%20 ucuz')
})
test('segmentler', () => {
  const f = (tur: string, sehir: string, uygun: boolean) => ({ turler: [tur], sehir, uygun, iletisim: true, takipte: false })
  expect(segmentler([f('Toptancı', 'Roma', false), f('Distribütör', 'Milano', true), f('Distribütör', 'Şehir bilinmiyor', true)])[0]).toEqual({ tur: 'Distribütör', firma: 2, uygun: 2, iletisim: 2, takipte: 0, sehirler: [['Milano', 1]] })
})
test('dışa aktarma: formül kaçışı, XML kaçışı, sayılar sayı kalır', () => {
  expect(csv([['=1+1', 'a"b', 2.5, null]])).toBe('\ufeff"\'=1+1";"a""b";2,5;')
  const z = unzipSync(xlsx([{ ad: 'Ülkeler/1', satirlar: [['Ad', 'Tutar'], ['A&B <x>\u0001', 1.5], ['=1', null]] }]))
  const s = strFromU8(z['xl/worksheets/sheet1.xml'])
  expect(s).toContain('A&amp;B &lt;x&gt;<'); expect(s).toContain('<v>1.5</v>'); expect(s).not.toContain('<f>')
  expect(strFromU8(z['xl/workbook.xml'])).toContain('name="Ülkeler 1"')
})
