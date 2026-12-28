import { expect, test } from 'vitest'
import type { Durum } from './durum'
import { uclu } from './uclu'

const t = (firma: string, asama: string) => ({ firma, urun: 'u', asama, notlar: [], hatirlat: '' })
const d = (x: object) => ({ urunler: [], secili: null, ulkeler: [], aranan: null, takip: [], elenen: [], okunan: [], firmalar: [], is: null, okumaIsi: null, ...x }) as Durum
test('iki kişinin farklı satırlardaki değişikliği birlikte kalır', () => {
  const temel = d({ takip: [t('a', 'Yeni'), t('b', 'Yeni'), t('c', 'Yeni')] })
  const benim = d({ takip: [t('a', 'Teklif'), t('b', 'Yeni')], ulkeler: ['IT'] }), onlar = d({ takip: [t('a', 'Yeni'), t('b', 'Görüşme'), t('c', 'Yeni'), t('d', 'Yeni')], secili: 'u' })
  const s = uclu(temel, benim, onlar)
  expect(s.takip.map((x) => `${x.firma}:${x.asama}`)).toEqual(['a:Teklif', 'b:Görüşme', 'd:Yeni'])
  expect([s.ulkeler, s.secili]).toEqual([['IT'], 'u'])
})
