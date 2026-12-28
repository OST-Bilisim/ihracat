import { useEffect, useState } from 'react'
import { Baslik, Bos, Rozet } from './ortak'
import { UrunSecici } from './Pazar'
import type { KayitliUrun } from './durum'
import { ARAMA_UCRETLI, ARAMA_VAR, aramaAnahtari, firmalar, gecerliUlkeler, guncelle, tarihYaz, useDurum, UYE } from './durum'
import { uyum, type Bant } from './puan'
import { arastir, useSunucu } from './sunucu'
import { ULKELER, type Firma, type Tur, type UrunId } from './veri'

const ADIMLAR = ['Kaynaklarda aranıyor', 'Aynı firmalar birleştiriliyor', 'Kanıtlar kontrol ediliyor']
const GUVEN = { Yüksek: 3, Orta: 2, Düşük: 1 }
const SIRA: Record<Bant, number> = { yuksek: 4, orta: 3, incelenmeli: 2, yetersiz: 1, 'liste-disi': 0 }
const sonKanit = (f: Firma) => f.kanit.map((k) => k.tarih).sort().at(-1)!
export const firmaUyumu = (f: Firma, urun: UrunId) => uyum(f.urun[urun].puan, f.rolPuan)

export function Kesif() {
  const { urunler, secili, ulkeler: tumUlkeler, aranan, takip, elenen } = useDurum()
  const [adim, setAdim] = useState(-1)
  const [turler, setTurler] = useState<Tur[]>([])
  const [sira, setSira] = useState('uyum')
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
  const gorunen = adaylar
    .filter((x) => !turler.length || turler.includes(x.f.tur))
    .sort((a, b) =>
      sira === 'guven' ? GUVEN[b.f.guven] - GUVEN[a.f.guven]
      : sira === 'tarih' ? sonKanit(b.f).localeCompare(sonKanit(a.f))
      : SIRA[b.bant] - SIRA[a.bant] || (b.puan ?? 0) - (a.puan ?? 0))
  const turSecenekleri = [...new Set(adaylar.map((x) => x.f.tur))]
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
          <div className="sonuc-ust">
            <h2>{adaylar.length} aday firma</h2>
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
                  <div className="esnek"><h3>{f.ad}</h3><p className="yer">{f.tur}, {f.sehir}, {ulkeAdi(f.ulke)}</p><p>{f.urun[urun.id].neden}</p></div>
                  <div className="durum"><Rozet bant={bant} /><span>Veri güveni: {f.guven.toLocaleLowerCase('tr')}</span><span>Son kontrol: {tarihYaz(sonKanit(f))}</span>
                    {takip.some((t) => t.firma === f.id && t.urun === urun.id) && <span className="takipte">Takipte</span>}</div>
                </a>
              </li>
            ))}
          </ul>
          {gorunen.length === 0 && turler.length > 0 && <p className="ipucu">Bu türde aday yok. Alıcı türü filtresini kaldırın.</p>}
          {elenenler.length > 0 && <Elenen baslik={`Uygun bulmadığınız ${elenenler.length} firma`}>
            {elenenler.map(({ f }) => <li key={f.id}><span><b>{f.ad}</b> {elendi(f)!.neden}</span><button className="metin" onClick={() => guncelle((d) => ({ elenen: d.elenen.filter((e) => !(e.firma === f.id && e.urun === urun.id)) }))}>Geri al</button></li>)}
          </Elenen>}
          {listedisi.length > 0 && <Elenen baslik={`Uygun olmadığı için listelenmeyen ${listedisi.length} firma`}>
            {listedisi.map(({ f }) => <li key={f.id}><span><b>{f.ad}</b> {f.rolPuan !== null && f.rolPuan < 50 ? `${f.tur}. ` : ''}{f.urun[urun.id].neden}</span></li>)}
          </Elenen>}
        </>
      )}
    </>
  )
}

const AramaKapali = () => (
  <section className="bos">
    <h2>Kendi ürününüz için firma araştırması henüz açık değil</h2>
    <p>Kataloğunuz okundu ve ürününüz kaydedildi. Gerçek alıcı firmaları webde arama bu sürümde kapalı. Akışın nasıl çalıştığını örnek ürünlerden biriyle görebilirsiniz.</p>
    <a className="dugme" href="#urun-ekle">Örnek ürün ekle</a>
  </section>
)

function GercekArama({ urun }: { urun: KayitliUrun }) {
  const { ulkeler, is, firmalar: bulunan, aranan } = useDurum()
  const { ilerleme, hata, kullanim, basliyor, paketGerek } = useSunucu()
  const kod = ulkeler[0] ?? ''
  const ulke = ULKELER.find((u) => u.kod === kod)
  const varOlan = bulunan.filter((f) => f.ulke === kod && f.urun[urun.id]).length
  const bosDondu = !is && !varOlan && aranan === aramaAnahtari(urun.id, ulkeler)
  return (
    <>
      <div className="arama">
        <label className="secici" htmlFor="ulke-sec">Ülke
          <select id="ulke-sec" value={kod} disabled={Boolean(is)} onChange={(e) => guncelle({ ulkeler: [e.target.value] })}>
            {!kod && <option value="">Seçin</option>}{ULKELER.map((u) => <option key={u.kod} value={u.kod}>{u.ad}</option>)}
          </select>
        </label>
        <button disabled={!kod || Boolean(is) || basliyor} onClick={() => arastir(urun, kod)}>{varOlan ? 'Daha fazla firma ara' : 'Firmaları araştır'}</button>
      </div>
      {hata && <p className="uyari" role="alert">{hata}{paketGerek && <> <a href="#paket">Paketleri gör</a></>}</p>}
      {is && (
        <section className="bekle" role="status">
          <h2>{ULKELER.find((u) => u.kod === is.ulke)!.ad} araştırılıyor</h2>
          <p>{ilerleme.arama} {ARAMA_UCRETLI ? 'web araması yapıldı' : 'firmanın sitesine bakılıyor'}, {ilerleme.sayfa} sayfa açıldı.{ilerleme.son && <> Son: <span className="son">{ilerleme.son}</span></>}</p>
          <p className="kucuk">{ARAMA_UCRETLI ? 'Birkaç dakika' : 'En çok üç dakika'} sürebilir. Sayfadan ayrılabilirsiniz, sonuç burada görünür.</p>
        </section>
      )}
      {bosDondu && <p className="ipucu">{ulke!.ad} için bu aramada uygun firma bulunamadı. Ürün adını daha genel yazıp (örneğin “küresel vana”) ya da başka bir ülke seçip yeniden deneyebilirsiniz.</p>}
      {!is && !ARAMA_UCRETLI && <p className="ipucu">Aday firmalar <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps</a> açık firma rehberinden seçilir, her firmanın kendi sitesi düğmeye bastığınız anda açılıp ürününüz orada aranır. Her aramada 90’a kadar siteye bakılır.</p>}
      {!is && ARAMA_UCRETLI && !UYE && <p className="ipucu">Her araştırma Claude API hesabınızdan ücret düşer. Bu ay {kullanim.harcanan.toLocaleString('tr', { maximumFractionDigits: 2 })} $ kullanıldı, sınır {kullanim.sinir.toLocaleString('tr')} $.</p>}
    </>
  )
}
const Elenen = ({ baslik, children }: { baslik: string; children: React.ReactNode }) => <details className="aciklama"><summary>{baslik}</summary><ul>{children}</ul></details>
