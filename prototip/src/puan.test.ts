import { describe, expect, it } from 'vitest'
import { pazarPuanlari, ucluUyum, uyum } from './puan'
import { FIRMALAR, URUNLER } from './veri'

describe('uyum', () => {
  it('brifteki A13 örneğini verir', () => expect(uyum(100, 75)).toEqual({ puan: 91.25, bant: 'yuksek' }))
  it('rakip üreticiyi listelemez', () => expect(uyum(100, 0).bant).toBe('liste-disi'))
  it('ilgisiz ürün satan distribütörü listelemez', () => expect(uyum(25, 100).bant).toBe('liste-disi'))
  it('kanıt yoksa puan vermez', () => expect(uyum(100, null)).toEqual({ puan: null, bant: 'yetersiz' }))
  it('bant sınırları', () => {
    expect(uyum(75, 100).bant).toBe('yuksek')
    expect(uyum(75, 50).bant).toBe('orta')
    expect(uyum(50, 50).bant).toBe('incelenmeli')
  })
})

describe('üç ayrı puan', () => {
  const b = (sektor: 0 | 25 | 50 | 75 | 100 | null, teknik: typeof sektor, rol: typeof sektor) => ucluUyum({ sektor, teknik, rol }).bant
  it('güçlü puan zayıf olanı örtmez', () => { expect(b(100, 25, 100)).toBe('incelenmeli'); expect(b(100, 100, 50)).toBe('orta'); expect(b(100, 75, 75)).toBe('yuksek') })
  it('bilinmeyen puan yüksek göstermez', () => { expect(b(100, 100, null)).toBe('incelenmeli'); expect(b(75, null, null)).toBe('yetersiz') })
  it('yabancı sektör ya da rakip listelenmez', () => { expect(b(0, 100, 100)).toBe('liste-disi'); expect(b(100, 100, 0)).toBe('liste-disi') })
})

describe('pazar puanı', () => {
  it('eksik ölçütte puan vermez', () => {
    const p = pazarPuanlari([
      { ithalat: 10, buyume: 1, pay: 1 }, { ithalat: 100, buyume: 5, pay: 9 }, { ithalat: 50, buyume: null, pay: 3 },
    ])
    expect(p[0]!.toplam).toBe(0)
    expect(p[1]!.toplam).toBeCloseTo(100)
    expect(p[2]).toBeNull()
  })
  it('eşit değerler 50 olur', () =>
    expect(pazarPuanlari([{ ithalat: 5, buyume: 2, pay: 1 }, { ithalat: 5, buyume: 2, pay: 1 }])[0]!.toplam).toBe(50))
})

describe('örnek veri', () => {
  it('her ürün ve ülkede gösterilecek aday var', () => {
    for (const u of URUNLER) for (const c of ['IT', 'AZ'])
      expect(FIRMALAR.filter((f) => f.ulke === c && uyum(f.urun[u.id].puan, f.rolPuan).bant !== 'liste-disi').length).toBeGreaterThan(1)
  })
  it('gösterilen her adayın kaynağı var', () => {
    for (const f of FIRMALAR) expect(f.kanit.length).toBeGreaterThan(0)
  })
})
