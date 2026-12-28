import { Baslik, Bos } from './ortak'
import { gecerliUlkeler, git, guncelle, useDurum } from './durum'
import { pazarPuanlari } from './puan'
import { PAZAR, ULKELER } from './veri'

export function UrunSecici() {
  const { urunler, secili } = useDurum()
  if (urunler.length < 2) return null
  return (
    <label className="secici" htmlFor="urun-sec">Ürün
      <select id="urun-sec" value={secili ?? ''} onChange={(e) => guncelle({ secili: e.target.value as typeof secili })}>
        {urunler.map((u) => <option key={u.id} value={u.id}>{u.ad}</option>)}
      </select>
    </label>
  )
}

export function Pazar() {
  const { urunler, secili, ulkeler: tumUlkeler } = useDurum()
  const urun = urunler.find((u) => u.id === secili)
  const ulkeler = gecerliUlkeler(urun, tumUlkeler)
  if (!urun) return <Bos baslik="Önce bir ürün ekleyin" metin="Ülke önerisi, ürününüzün HS koduna göre hazırlanır." git="urun-ekle" dugme="Ürün ekle" />

  if (urun.tanim) return <UlkeSec urun={urun.ad} />

  const veri = ULKELER.map((u) => PAZAR[urun.id][u.kod])
  const puanlar = urun.hsOnay ? pazarPuanlari(veri) : veri.map(() => null)
  const satirlar = ULKELER.map((u, i) => ({ ...u, v: veri[i], p: puanlar[i] })).sort((a, b) => (b.p?.toplam ?? -1) - (a.p?.toplam ?? -1))
  const degistir = (kod: string) => guncelle({ ulkeler: ulkeler.includes(kod) ? ulkeler.filter((k) => k !== kod) : [...ulkeler, kod] })

  return (
    <>
      <Baslik alt={`${urun.ad} için ülkeler. Bu örnekteki ticaret sayıları kurgudur.`} yan={<UrunSecici />}>Hangi ülkeye satabilirsiniz?</Baslik>
      {!urun.hsOnay && <p className="uyari">HS kodunu onaylamadığınız için ülkeler puanlanmadı. <a href="#urun-duzenle">Kodu kontrol edin</a></p>}
      <ul className="ulkeler">
        {satirlar.map(({ kod, ad, firmaVar, not, v, p }) => (
          <li key={kod} className={ulkeler.includes(kod) ? 'secili' : ''}>
            <div className="ulke">
              <h2>{ad}</h2><p>{not}</p>
            </div>
            <div className="gosterge">
              <Cubuk ad="İthalat" deger={`${v.ithalat} milyon $`} oran={p?.hacim} />
              <Cubuk ad="Yıllık büyüme" deger={v.buyume === null ? 'Veri yok' : `%${v.buyume}`} oran={p?.buyume} />
              <Cubuk ad="Türkiye’nin payı" deger={`%${v.pay}`} oran={p?.pay} />
            </div>
            <div className="ulke-puan">
              {p ? <><b>{Math.round(p.toplam)}</b><span>pazar puanı</span></> : <span>{urun.hsOnay ? 'Veri yetersiz' : 'Puanlanmadı'}</span>}
            </div>
            {firmaVar
              ? <button className={ulkeler.includes(kod) ? '' : 'ikincil'} aria-pressed={ulkeler.includes(kod)} onClick={() => degistir(kod)}>{ulkeler.includes(kod) ? 'Seçildi' : 'Seç'}</button>
              : <span className="kapali">Prototipte firma örneği yok</span>}
          </li>
        ))}
      </ul>
      <details className="aciklama">
        <summary>Pazar puanı nasıl hesaplanıyor?</summary>
        <p>İthalat hacmi %40, büyüme %35, Türkiye’nin payı %25 ağırlık taşır. Her gösterge bu listedeki ülkelere göre ölçeklenir. Eksik verisi olan ülke puan almaz.</p>
        <p>Türkiye’nin payının yüksek olması talebin kanıtı olabileceği gibi Türk firmaları arasında yoğun rekabet anlamına da gelebilir. Puan, satış garantisi değildir.</p>
      </details>
      <div className="alt-cubuk">
        <span>{ulkeler.length ? `Seçilen: ${ULKELER.filter((u) => ulkeler.includes(u.kod)).map((u) => u.ad).join(', ')}` : 'En az bir ülke seçin'}</span>
        <button disabled={!ulkeler.length} onClick={() => git('kesif')}>Bu ülkelerde firma bul</button>
      </div>
    </>
  )
}

/** Kullanıcının kendi ürününde ticaret verisi henüz bağlı değildir; uydurma puan göstermek yerine ülke doğrudan seçilir. */
function UlkeSec({ urun }: { urun: string }) {
  const ulkeler = useDurum().ulkeler.filter((k) => ULKELER.some((u) => u.kod === k))
  return (
    <>
      <Baslik alt={`${urun} için araştırılacak ülkeleri seçin. Birden fazla seçebilirsiniz.`} yan={<UrunSecici />}>Hangi ülkelere satmak istiyorsunuz?</Baslik>
      <p className="ipucu">Ülkeler henüz puanlanmıyor, çünkü gerçek ithalat verisi bağlı değil.</p>
      <ul className="ulkeler yalin">
        {ULKELER.map(({ kod, ad, not }) => {
          const secili = ulkeler.includes(kod)
          return (
            <li key={kod} className={secili ? 'secili' : ''}>
              <div className="ulke"><h2>{ad}</h2>{kod !== 'UZ' && <p>{not}</p>}</div>
              <button className={secili ? '' : 'ikincil'} aria-pressed={secili} onClick={() => guncelle({ ulkeler: secili ? ulkeler.filter((k) => k !== kod) : [...ulkeler, kod] })}>{secili ? 'Seçildi' : 'Seç'}</button>
            </li>
          )
        })}
      </ul>
      <div className="alt-cubuk">
        <span>{ulkeler.length ? `Seçilen: ${ULKELER.filter((u) => ulkeler.includes(u.kod)).map((u) => u.ad).join(', ')}` : 'En az bir ülke seçin'}</span>
        <button disabled={!ulkeler.length} onClick={() => git('kesif')}>{ulkeler.length > 1 ? 'Bu ülkelerde firma bul' : 'Bu ülkede firma bul'}</button>
      </div>
    </>
  )
}

function Cubuk({ ad, deger, oran }: { ad: string; deger: string; oran?: number }) {
  return <div><span>{ad}</span><b>{deger}</b><i><i style={{ width: `${oran === undefined ? 0 : Math.max(3, oran)}%` }} /></i></div>
}
