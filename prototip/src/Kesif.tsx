import { useEffect, useState } from 'react'
import { Baslik, Bos, Rozet } from './ortak'
import { UrunSecici } from './Pazar'
import type { KayitliUrun } from './durum'
import { ARAMA_UCRETLI, ARAMA_VAR, aramaAnahtari, firmalar, gecerliUlkeler, guncelle, tarihYaz, useDurum, UYE } from './durum'
import { EKSENLER, puanAdi, ucluUyum, uyum, type Bant } from './puan'
import { arastir, hakGetir, useSunucu } from './sunucu'
import { turleri, turYaz, ULKELER, type Eksenler, type Firma, type Tur, type UrunId } from './veri'

const ADIMLAR = ['Kaynaklarda aranıyor', 'Aynı firmalar birleştiriliyor', 'Kanıtlar kontrol ediliyor']
const GUVEN = { Yüksek: 3, Orta: 2, Düşük: 1 }
const SIRA: Record<Bant, number> = { yuksek: 4, orta: 3, incelenmeli: 2, yetersiz: 1, 'liste-disi': 0 }
const sonKanit = (f: Firma) => f.kanit.map((k) => k.tarih).sort().at(-1)!
export const firmaUyumu = (f: Firma, urun: UrunId) => {
  const e = f.urun[urun].eksenler
  return e ? ucluUyum({ sektor: e.sektor.puan, teknik: e.teknik.puan, rol: e.rol.puan }) : uyum(f.urun[urun].puan, f.rolPuan)
}

export function Kesif() {
  const { urunler, secili, ulkeler: tumUlkeler, aranan, takip, elenen } = useDurum()
  const [adim, setAdim] = useState(-1)
  const [turler, setTurler] = useState<Tur[]>([])
  const [sira, setSira] = useState('uyum')
  const [suzulen, setSuzulen] = useState<string[]>([])
  const urun = urunler.find((u) => u.id === secili), kendi = Boolean(urun?.tanim)
  const ulkeler = gecerliUlkeler(urun, tumUlkeler)
  const anahtar = urun ? aramaAnahtari(urun.id, ulkeler) : ''

  useEffect(() => {
    if (adim < 0) return
    const t = setTimeout(() => {
      if (adim < ADIMLAR.length - 1) setAdim(adim + 1)
      else { guncelle({ aranan: anahtar }); setAdim(-1) }
    }, 800)
    return () => clearTimeout(t)
  }, [adim, anahtar])

  if (!urun) return <Bos baslik="Önce bir ürün ekleyin" metin="Firmalar, ürününüzün özelliklerine göre bulunur." git="urun-ekle" dugme="Ürün ekle" />

  const bitti = kendi || (aranan === anahtar && adim < 0)
  const tumu = firmalar().filter((f) => ulkeler.includes(f.ulke) && f.urun[urun.id]).map((f) => ({ f, ...firmaUyumu(f, urun.id) }))
  const elendi = (f: Firma) => elenen.find((e) => e.firma === f.id && e.urun === urun.id)
  const adaylar = tumu.filter((x) => x.bant !== 'liste-disi' && !elendi(x.f))
  const listedisi = tumu.filter((x) => x.bant === 'liste-disi')
  const elenenler = tumu.filter((x) => x.bant !== 'liste-disi' && elendi(x.f))
  const ulkeSecenekleri = ulkeler.filter((k) => adaylar.some((x) => x.f.ulke === k)), ulkeSuz = suzulen.filter((k) => ulkeSecenekleri.length > 1 && ulkeSecenekleri.includes(k))
  const gorunen = adaylar
    .filter((x) => (!turler.length || turleri(x.f).some((t) => turler.includes(t))) && (!ulkeSuz.length || ulkeSuz.includes(x.f.ulke)))
    .sort((a, b) =>
      sira === 'guven' ? GUVEN[b.f.guven] - GUVEN[a.f.guven]
      : sira === 'tarih' ? sonKanit(b.f).localeCompare(sonKanit(a.f))
      : SIRA[b.bant] - SIRA[a.bant] || (b.puan ?? 0) - (a.puan ?? 0))
  const turSecenekleri = [...new Set(adaylar.flatMap((x) => turleri(x.f)))]
  const ulkeAdi = (k: string) => ULKELER.find((u) => u.kod === k)!.ad

  return (
    <>
      <Baslik alt={`${urun.ad} satın alabilecek firmalar${kendi ? '' : ' (kurgusal örnek)'}`} yan={<UrunSecici />}>Firma keşfi</Baslik>
      {kendi ? ARAMA_VAR ? <GercekArama urun={urun} /> : <AramaKapali /> : <div className="arama">
        <fieldset className="secenekler">
          <legend>Ülke</legend>
          {ULKELER.filter((u) => u.firmaVar).map((u) => (
            <label key={u.kod} htmlFor={`ulke-${u.kod}`}><input id={`ulke-${u.kod}`} type="checkbox" checked={ulkeler.includes(u.kod)} disabled={adim >= 0}
              onChange={(e) => guncelle({ ulkeler: e.target.checked ? [...ulkeler, u.kod] : ulkeler.filter((k) => k !== u.kod) })} />{u.ad}</label>
          ))}
        </fieldset>
        <button disabled={!ulkeler.length || adim >= 0 || bitti} onClick={() => { setTurler([]); setAdim(0) }}>{bitti ? 'Arama tamamlandı' : 'Firmaları bul'}</button>
      </div>}

      {adim >= 0 && (
        <section className="bekle" role="status">
          <h2>{ADIMLAR[adim]}</h2>
          <ol className="adimlar">{ADIMLAR.map((a, i) => <li key={a} className={i < adim ? 'tamam' : i === adim ? 'simdi' : ''}>{a}</li>)}</ol>
          <button className="metin" onClick={() => setAdim(-1)}>Aramayı iptal et</button>
        </section>
      )}
      {!bitti && adim < 0 && <p className="ipucu">{ulkeler.length ? 'Aramayı başlatmak için “Firmaları bul” düğmesine basın.' : <>Ülke seçin ya da <a href="#pazar">size ülke önermemizi isteyin</a>.</>}</p>}

      {bitti && (!kendi || tumu.length > 0) && (
        <>
          {ulkeSecenekleri.length > 1 && <div className="secenekler ulke-suz" role="group" aria-label="Sonuçları ülkeye göre göster">
            <span>Göster</span>
            <label htmlFor="suz-hepsi"><input id="suz-hepsi" type="checkbox" checked={!ulkeSuz.length} onChange={() => setSuzulen([])} />Bütün ülkeler</label>
            {ulkeSecenekleri.map((k) => <label key={k} htmlFor={`suz-${k}`}><input id={`suz-${k}`} type="checkbox" checked={ulkeSuz.includes(k)} onChange={(e) => setSuzulen(e.target.checked ? [...ulkeSuz, k] : ulkeSuz.filter((x) => x !== k))} />{ulkeAdi(k)} ({adaylar.filter((x) => x.f.ulke === k).length})</label>)}
          </div>}
          <div className="sonuc-ust">
            <h2>{ulkeSuz.length ? adaylar.filter((x) => ulkeSuz.includes(x.f.ulke)).length : adaylar.length} aday firma</h2>
            <div className="secenekler" role="group" aria-label="Alıcı türü">
              {turSecenekleri.map((t) => <label key={t} htmlFor={`tur-${t}`}><input id={`tur-${t}`} type="checkbox" checked={turler.includes(t)} onChange={(e) => setTurler(e.target.checked ? [...turler, t] : turler.filter((x) => x !== t))} />{t}</label>)}
            </div>
            <label className="secici" htmlFor="sirala">Sırala
              <select id="sirala" value={sira} onChange={(e) => setSira(e.target.value)}><option value="uyum">Uyum</option><option value="guven">Veri güveni</option><option value="tarih">Güncellik</option></select>
            </label>
          </div>
          <ul className="liste firmalar">
            {gorunen.map(({ f, bant }) => (
              <li key={f.id}>
                <a href={`#firma-${f.id}`}>
                  <div className="esnek"><h3>{f.ad}</h3><p className="yer">{turYaz(f)}, {f.sehir}, {ulkeAdi(f.ulke)}</p>{f.urun[urun.id].eksenler && <Puanlar e={f.urun[urun.id].eksenler!} />}<p>{f.urun[urun.id].neden}</p></div>
                  <div className="durum"><Rozet bant={bant} /><span>Veri güveni: {f.guven.toLocaleLowerCase('tr')}</span><span>Son kontrol: {tarihYaz(sonKanit(f))}</span>
                    {takip.some((t) => t.firma === f.id && t.urun === urun.id) && <span className="takipte">Takipte</span>}</div>
                </a>
              </li>
            ))}
          </ul>
          {gorunen.length === 0 && turler.length > 0 && <p className="ipucu">Bu seçimde aday yok. Alıcı türü veya ülke süzgecini kaldırın.</p>}
          {elenenler.length > 0 && <Elenen baslik={`Uygun bulmadığınız ${elenenler.length} firma`}>
            {elenenler.map(({ f }) => <li key={f.id}><span><b>{f.ad}</b> {elendi(f)!.neden}</span><button className="metin" onClick={() => guncelle((d) => ({ elenen: d.elenen.filter((e) => !(e.firma === f.id && e.urun === urun.id)) }))}>Geri al</button></li>)}
          </Elenen>}
          {listedisi.length > 0 && <Elenen baslik={`Uygun olmadığı için listelenmeyen ${listedisi.length} firma`}>
            {listedisi.map(({ f }) => <li key={f.id}><span><b>{f.ad}</b> {f.rolPuan !== null && f.rolPuan < 50 ? `${turYaz(f)}. ` : ''}{f.urun[urun.id].neden}</span></li>)}
          </Elenen>}
        </>
      )}
    </>
  )
}

export const Puanlar = ({ e }: { e: Eksenler }) => <ul className="puanlar">{EKSENLER.map(([k, ad]) => <li key={k} className={(e[k].puan ?? 0) >= 75 ? 'iyi' : ''}>{ad}: <b>{puanAdi(e[k].puan)}</b></li>)}</ul>

const AramaKapali = () => (
  <section className="bos">
    <h2>Kendi ürününüz için firma araştırması henüz açık değil</h2>
    <p>Kataloğunuz okundu ve ürününüz kaydedildi. Gerçek alıcı firmaları webde arama bu sürümde kapalı. Akışın nasıl çalıştığını örnek ürünlerden biriyle görebilirsiniz.</p>
    <a className="dugme" href="#urun-ekle">Örnek ürün ekle</a>
  </section>
)

function GercekArama({ urun }: { urun: KayitliUrun }) {
  const { ulkeler: tumUlkeler, isler, firmalar: bulunan, arananlar } = useDurum()
  const { ilerleme, hata, kullanim, basliyor, paketGerek } = useSunucu()
  const [kalan, setKalan] = useState<number | null>(null)
  const ulkeler = gecerliUlkeler(urun, tumUlkeler), n = ulkeler.length, suruyor = isler.length > 0
  useEffect(() => { if (UYE && !isler.length) hakGetir().then(setKalan, () => { /* sayı gösterilmez; sınırı sunucu denetler */ }) }, [isler.length])
  const ad = (k: string) => ULKELER.find((u) => u.kod === k)!.ad
  const varOlan = (k: string) => bulunan.some((f) => f.ulke === k && f.urun[urun.id] && firmaUyumu(f, urun.id).bant !== 'liste-disi')
  const bosDonen = suruyor ? [] : ulkeler.filter((k) => !varOlan(k) && arananlar.includes(aramaAnahtari(urun.id, [k])))
  const eskiVar = !ARAMA_UCRETLI && n > 0 && ulkeler.every(varOlan) && bulunan.some((f) => ulkeler.includes(f.ulke) && f.urun[urun.id] && !f.urun[urun.id].eksenler)
  const asiyor = kalan !== null && kalan > 0 && n > kalan
  return (
    <>
      <div className="arama">
        <fieldset className="secenekler">
          <legend>Ülkeler</legend>
          {ULKELER.map((u) => (
            <label key={u.kod} htmlFor={`ulke-${u.kod}`}><input id={`ulke-${u.kod}`} type="checkbox" checked={ulkeler.includes(u.kod)} disabled={suruyor}
              onChange={(e) => guncelle({ ulkeler: e.target.checked ? [...ulkeler, u.kod] : ulkeler.filter((k) => k !== u.kod) })} />{u.ad}</label>
          ))}
        </fieldset>
        <button disabled={!n || suruyor || basliyor || asiyor} onClick={() => arastir(urun, ulkeler)}>{n && ulkeler.every(varOlan) ? 'Daha fazla firma ara' : n > 1 ? `${n} ülkeyi araştır` : 'Firmaları araştır'}</button>
      </div>
      {!suruyor && kalan !== null && <p className={asiyor ? 'uyari' : 'ipucu'}>{n > 0 && `${n > 1 ? `${n} ülke seçtiniz, bu` : 'Bu'} araştırma ${n} hak kullanır. `}Kalan hakkınız: {kalan}.{asiyor && <> {kalan === 1 ? 'Tek ülke' : `En çok ${kalan} ülke`} seçin ya da <a href="#paket">paketleri görün</a>.</>}{!asiyor && n > 0 && ' Firma bulunamayan ülke haktan düşmez.'}</p>}
      {hata && <p className="uyari" role="alert">{hata}{paketGerek && <> <a href="#paket">Paketleri gör</a></>}</p>}
      {suruyor && (
        <section className="bekle" role="status">
          <h2>{isler.length > 1 ? `${isler.length} ülke araştırılıyor` : `${ad(isler[0].ulke)} araştırılıyor`}</h2>
          <ul className="adimlar">{isler.map((x) => {
            const i = ilerleme[x.id]
            return <li key={x.id} className={i?.durum === 'suruyor' ? 'simdi' : ''}>{ad(x.ulke)}: {i?.durum !== 'suruyor' ? 'sırada' : <>{i.arama} {ARAMA_UCRETLI ? 'web araması yapıldı' : 'firmanın sitesine bakılıyor'}, {i.sayfa} sayfa açıldı.{i.son && <> Son: <span className="son">{i.son}</span></>}</>}</li>
          })}</ul>
          <p className="kucuk">Ülkeler sırayla araştırılır, her biri {ARAMA_UCRETLI ? 'birkaç dakika' : 'en çok üç dakika'} sürebilir. Biten ülkenin firmaları aşağıya eklenir. Sayfadan ayrılabilirsiniz.</p>
        </section>
      )}
      {!suruyor && eskiVar && <p className="ipucu">Bu listedeki bazı firmalar eski yöntemle bulundu. “Daha fazla firma ara” düğmesi önce onları yeniden değerlendirir, uygun olmayanları listeden çıkarır.</p>}
      {bosDonen.length > 0 && <p className="ipucu">{bosDonen.map(ad).join(', ')} için uygun firma bulunamadı. Ürün adını daha genel yazıp (örneğin “küresel vana”) ya da başka bir ülke seçip yeniden deneyebilirsiniz.</p>}
      {!suruyor && !ARAMA_UCRETLI && <p className="ipucu">Aday firmalar <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps</a> açık firma rehberinden seçilir, her firmanın kendi sitesi düğmeye bastığınız anda açılır. Sektörel uyum, teknik ürün uyumu ve satın alma rolü ayrı ayrı puanlanır; genel uyumu en zayıf olan belirler. Her ülkede 90’a kadar siteye bakılır.</p>}
      {!suruyor && ARAMA_UCRETLI && !UYE && <p className="ipucu">Her araştırma Claude API hesabınızdan ücret düşer. Bu ay {kullanim.harcanan.toLocaleString('tr', { maximumFractionDigits: 2 })} $ kullanıldı, sınır {kullanim.sinir.toLocaleString('tr')} $.</p>}
    </>
  )
}
const Elenen = ({ baslik, children }: { baslik: string; children: React.ReactNode }) => <details className="aciklama"><summary>{baslik}</summary><ul>{children}</ul></details>
