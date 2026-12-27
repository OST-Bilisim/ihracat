import { useEffect, useState } from 'react'
import { Cizim } from './Cizim'
import { Baslik, Bilgi, Bilinmiyor } from './ortak'
import { ARAMA_VAR, git, guncelle, KULLANICI, urunBul, useDurum } from './durum'
import { PdfBaglanti, pdfVar } from './pdf'
import { katalogYukle, useSunucu } from './sunucu'
import { URUNLER, type Urun, type UrunId } from './veri'

export function Urunler() {
  const { urunler } = useDurum()
  return (
    <>
      <Baslik yan={<a className="dugme" href="#urun-ekle">Ürün ekle</a>}>Ürünlerim</Baslik>
      {urunler.length === 0 && <section className="bos"><h2>Henüz ürün eklemediniz</h2><p>Alıcı arayabilmek için önce bir ürününüzü tanıtın. Katalogdaki bilgiler sizin için doldurulur.</p><a className="dugme" href="#urun-ekle">İlk ürünü ekle</a></section>}
      <ul className="liste urunler">
        {urunler.map((k) => {
          const u = urunBul(k.id)
          return (
            <li key={k.id}>
              <Cizim urun={k.id} />
              <div className="esnek">
                <h2>{k.ad}</h2>
                <p>{k.kullanim}</p>
                <dl className="ozellik">
                  <Bilgi ad="HS kodu">{!u.hs ? <Bilinmiyor /> : <>{u.hs} {k.hsOnay ? '(onayladınız)' : <Bilinmiyor>(tahmini)</Bilinmiyor>}</>}</Bilgi>
                  {u.ozellikler.map((o) => <Bilgi key={o.id} ad={o.ad}>{k.degerler[o.id] || <Bilinmiyor />}</Bilgi>)}
                </dl>
                <div className="dugmeler">
                  <button onClick={() => { guncelle({ secili: k.id }); git('pazar') }}>Pazar öner</button>
                  <button className="ikincil" onClick={() => { guncelle({ secili: k.id }); git('kesif') }}>Firma bul</button>
                  <button className="metin" onClick={() => { guncelle({ secili: k.id }); git('urun-duzenle') }}>Düzenle</button>
                  <UrunSil id={k.id} />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function UrunSil({ id }: { id: UrunId }) {
  const [emin, setEmin] = useState(false)
  const sil = () => guncelle((d) => ({
    urunler: d.urunler.filter((u) => u.id !== id), takip: d.takip.filter((t) => t.urun !== id), elenen: d.elenen.filter((e) => e.urun !== id),
    secili: d.secili === id ? d.urunler.find((u) => u.id !== id)?.id ?? null : d.secili,
  }))
  return emin ? <><span>Ürün ve takipleri silinsin mi?</span><button className="ikincil" onClick={sil}>Sil</button><button className="metin" onClick={() => setEmin(false)}>Vazgeç</button></> : <button className="metin" onClick={() => setEmin(true)}>Sil</button>
}

export function UrunEkle() {
  const { urunler, okunan } = useDurum()
  const { okuma } = useSunucu()
  const [secilen, setSecilen] = useState<Urun | null>(null)
  const [hata, setHata] = useState('')

  async function yukle(f: File) {
    setHata('')
    if (f.size > 20_000_000) return setHata('Dosya 20 MB’tan büyük. Yalnızca ürün sayfalarını içeren daha küçük bir PDF yükleyin.')
    try {
      const yeni = await katalogYukle(f)
      if (!yeni.length) setHata('Bu dosyada ürün bulunamadı. Ürün özelliklerini içeren bir katalog deneyin.')
      if (yeni.length === 1) setSecilen(yeni[0])
    } catch (e) { setHata((e as Error).message) }
  }
  if (secilen) return <UrunFormu urun={secilen} />
  if (okuma) return <Okunuyor />

  return (
    <>
      <Baslik alt="Kataloğunuzu yükleyin. Ürün bilgileri otomatik doldurulur, siz kontrol edip onaylarsınız.">Hangi ürününüzü yurt dışına satmak istiyorsunuz?</Baslik>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      {okunan.length > 0 && <><h2>Kataloğunuzdan okunan ürünler</h2><ul className="kataloglar">
        {okunan.map((u) => <li key={u.id}><button onClick={() => setSecilen(u)}><Cizim urun={u.id} /><strong>{u.ad}</strong><span>{u.katalog}</span></button>
          <button className="metin" onClick={() => guncelle((d) => ({ okunan: d.okunan.filter((x) => x.id !== u.id) }))}>Listeden çıkar</button></li>)}
      </ul></>}
      {KULLANICI ? (
        <label className="yukle" htmlFor="katalog-dosya">
          <strong>Kendi kataloğunuz</strong>
          <span>PDF, en çok 20 MB. Dosyayı kendi sunucumuzdaki açık kaynak yapay zekâ okur; başka bir şirkete gönderilmez ve saklanmaz.</span>
          <span className="dosya-sec">PDF seç</span>
          <input className="gizli" id="katalog-dosya" type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) yukle(f) }} />
        </label>
      ) : <p className="ipucu">Kendi kataloğunuzu okutmak için <a href="https://ihracatcim.ostbilisim.com">ihracatcim.ostbilisim.com</a> adresinde giriş yapın.</p>}
      <h2>Ya da örnek bir katalogla deneyin</h2>
      <ul className="kataloglar">
        {URUNLER.map((u) => {
          const var_ = urunler.some((k) => k.id === u.id)
          return (
            <li key={u.id}>
              <button disabled={var_} onClick={() => setSecilen(u)}>
                <Cizim urun={u.id} /><strong>{u.ad}</strong><span>{var_ ? 'Ürünlerinize eklendi' : `${u.katalog}, ${u.sayfa} sayfa`}</span>
              </button>
              <PdfBaglanti urun={u.id}>PDF’i aç</PdfBaglanti>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Okunuyor() {
  const { okuma } = useSunucu()
  const [simdi, setSimdi] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setSimdi(Date.now()), 1000); return () => clearInterval(t) }, [])
  if (!okuma) return null
  return (
    <section className="bekle">
      <Cizim urun="" />
      <h1 role="status">Katalog okunuyor</h1>
      <p>{okuma.ad}, {Math.max(0, Math.round((simdi - okuma.basladi) / 1000))} saniye geçti. Kataloğun uzunluğuna göre yarım dakika ile iki dakika sürer. Sekmeyi kapatmayın.</p>
      {okuma.urunler.map((u, i) => (
        <div className="bulunan" key={i}><h2>{u.ad}</h2>
          <dl className="ozellik">{u.ozellikler.map((o) => <Bilgi key={o.ad} ad={o.ad}>{o.deger}</Bilgi>)}</dl></div>
      ))}
    </section>
  )
}

export function UrunDuzenle({ id }: { id: UrunId }) {
  return <UrunFormu urun={urunBul(id)} />
}

function UrunFormu({ urun }: { urun: Urun }) {
  const { urunler } = useDurum()
  const eski = urunler.find((k) => k.id === urun.id)
  const [ad, setAd] = useState(eski?.ad ?? urun.ad)
  const [kullanim, setKullanim] = useState(eski?.kullanim ?? urun.kullanim)
  const kendi = !URUNLER.some((u) => u.id === urun.id)
  const [hs, setHs] = useState(urun.hs)
  const [hsOnay, setHsOnay] = useState(eski?.hsOnay ?? false)
  const [degerler, setDegerler] = useState<Record<string, string>>(eski?.degerler ?? Object.fromEntries(urun.ozellikler.map((o) => [o.id, o.deger])))

  function kaydet() {
    const yeni = { id: urun.id, ad: ad.trim(), kullanim, hsOnay: kendi ? Boolean(hs.trim()) : hsOnay, degerler, ...(kendi && { tanim: { ...urun, hs: hs.trim() } }) }
    guncelle((d) => ({ urunler: eski ? d.urunler.map((k) => (k.id === urun.id ? yeni : k)) : [...d.urunler, yeni], secili: urun.id, okunan: d.okunan.filter((u) => u.id !== urun.id) }))
    git(eski || (kendi && !ARAMA_VAR) ? 'urunler' : 'pazar')
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); kaydet() }}>
      <Baslik alt={<>Bu bilgiler {urun.katalog} dosyasından çıkarıldı. {pdfVar(urun.id) && <>Karşılaştırmak için <PdfBaglanti urun={urun.id}>PDF’i açın</PdfBaglanti> ya da sayfa numarasına basın. </>}Yanlış olanı düzeltin, sonra onaylayın.</>}>Ürün bilgilerini kontrol edin</Baslik>
      {kendi && urun.okunan && urun.okunan.length < urun.sayfa && <p className="ipucu">Katalog {urun.sayfa} sayfa. Teknik bilgisi en yoğun {urun.okunan.length} sayfa okundu: {urun.okunan.join(', ')}.</p>}
      {kendi && Boolean(urun.elenen) && <p className="ipucu">Yapay zekânın yazdığı {urun.elenen} değer PDF’te bulunamadığı için buraya konmadı.</p>}
      <div className="iki">
        <div className="form">
          <label htmlFor="urun-ad">Ürün adı<input id="urun-ad" required value={ad} onChange={(e) => setAd(e.target.value)} /></label>
          <label htmlFor="urun-kullanim">Ne işe yarar, kim satın alır?<textarea id="urun-kullanim" rows={3} value={kullanim} onChange={(e) => setKullanim(e.target.value)} /></label>
          <fieldset>
            <legend>Teknik özellikler</legend>
            {urun.ozellikler.map((o) => (
              <label key={o.id} htmlFor={`oz-${o.id}`} className="satir">
                <span>{o.ad}<small>{o.sayfa ? <PdfBaglanti urun={urun.id} sayfa={o.sayfa}>Katalog, sayfa {o.sayfa}</PdfBaglanti> : o.deger ? 'Sayfası belirlenemedi' : 'Katalogda bulunamadı'}</small></span>
                <input id={`oz-${o.id}`} value={degerler[o.id] ?? ''} placeholder="Boş kalırsa bilinmiyor sayılır" onChange={(e) => setDegerler({ ...degerler, [o.id]: e.target.value })} />
              </label>
            ))}
          </fieldset>
        </div>
        <aside>
          <div className="levha"><Cizim urun={urun.id} /></div>
          {kendi ? (
            <label htmlFor="hs-kodu">HS kodu<input id="hs-kodu" value={hs} maxLength={20} placeholder="Örneğin 8414.59" onChange={(e) => setHs(e.target.value)} />
              <small>{urun.hs ? 'Katalogda yazan kod.' : 'Katalogda yazmıyor.'} Bilmiyorsanız boş bırakın, gümrük müşavirinize sorun.</small></label>
          ) : (
            <label className="onay" htmlFor="hs-onay">
              <input id="hs-onay" type="checkbox" checked={hsOnay} onChange={(e) => setHsOnay(e.target.checked)} />
              <span><strong>HS kodu {urun.hs} doğru</strong>{urun.hsAd}. Bu kod bir tahmindir. Onaylamazsanız ülkeler puanla sıralanmaz. Emin değilseniz gümrük müşavirinize sorun.</span>
            </label>
          )}
          <button type="submit">{eski ? 'Değişiklikleri kaydet' : 'Ürünü onayla'}</button>
        </aside>
      </div>
    </form>
  )
}
