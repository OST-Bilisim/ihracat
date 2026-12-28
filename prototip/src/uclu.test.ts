import { expect, test } from 'vitest'
import { BOS, type Durum } from './durum'
import { uclu } from './uclu'

const t = (firma: string, asama: Durum['takip'][number]['asama']) => ({ firma, urun: 'u', asama, notlar: [], hatirlat: '' })
const d = (x: Partial<Durum>): Durum => ({ ...BOS, ...x })
test('iki kişinin farklı satırlardaki değişikliği birlikte kalır', () => {
  const temel = d({ takip: [t('a', 'Yeni'), t('b', 'Yeni'), t('c', 'Yeni')] })
  const benim = d({ takip: [t('a', 'Teklif'), t('b', 'Yeni')], ulkeler: ['IT'] }), onlar = d({ takip: [t('a', 'Yeni'), t('b', 'Görüşme'), t('c', 'Yeni'), t('d', 'Yeni')], secili: 'u' })
  const s = uclu(temel, benim, onlar)
  expect(s.takip.map((x) => `${x.firma}:${x.asama}`)).toEqual(['a:Teklif', 'b:Görüşme', 'd:Yeni'])
  expect([s.ulkeler, s.secili]).toEqual([['IT'], 'u'])
})
