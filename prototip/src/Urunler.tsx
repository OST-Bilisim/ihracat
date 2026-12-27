import { useState } from 'react'
import { Cizim } from './Cizim'
import { Baslik, Bilgi, Bilinmiyor } from './ortak'
import { GERCEK, git, guncelle, urunBul, useDurum } from './durum'
import { katalogYukle } from './sunucu'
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
                  <Bilgi ad="HS kodu">{u.hs} {k.hsOnay ? '(onayladınız)' : <Bilinmiyor>(tahmini)</Bilinmiyor>}</Bilgi>
                  {u.ozellikler.map((o) => <Bilgi key={o.id} ad={o.ad}>{k.degerler[o.id] || <Bilinmiyor />}</Bilgi>)}
                </dl>
                <div className="dugmeler">
                  <button onClick={() => { guncelle({ secili: k.id }); git('pazar') }}>Pazar öner</button>
                  <button className="ikincil" onClick={() => { guncelle({ secili: k.id }); git('kesif') }}>Firma bul</button>
                  <button className="metin" onClick={() => { guncelle({ secili: k.id }); git('urun-duzenle') }}>Düzenle</button>
                  {GERCEK && <UrunSil id={k.id} />}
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
  return GERCEK ? <GercekUrunEkle /> : <OrnekUrunEkle />
}

function GercekUrunEkle() {
  const { okunan } = useDurum()
  const [dosya, setDosya] = useState('')
  const [secilen, setSecilen] = useState<Urun | null>(null)
  const [hata, setHata] = useState('')

  async function yukle(f: File) {
    setHata(''); setDosya(f.name)
    try {
      const yeni = await katalogYukle(f)
      if (!yeni.length) setHata('Bu dosyada ürün bulunamadı. Başka bir katalog deneyin.')
      if (yeni.length === 1) setSecilen(yeni[0])
    } catch (e) { setHata((e as Error).message) }
    setDosya('')
  }
  if (secilen) return <UrunFormu urun={secilen} />
  if (dosya) return <section className="bekle" role="status"><Cizim urun="" /><h1>Katalog okunuyor</h1><p>{dosya}. Bir iki dakika sürebilir, bu sayfada kalın.</p></section>
  return (
    <>
      <Baslik alt="Kataloğunuzu yükleyin. Ürün bilgileri otomatik doldurulur, siz kontrol edip onaylarsınız.">Hangi ürününüzü yurt dışına satmak istiyorsunuz?</Baslik>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <label className="yukle" htmlFor="katalog-dosya">
        <strong>Ürün kataloğu</strong><span>PDF, en çok 20 MB. Dosya okunmak için Claude API’ye gönderilir, sunucuda saklanmaz.</span>
        <span className="dosya-sec">PDF seç</span>
        <input className="gizli" id="katalog-dosya" type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) yukle(f) }} />
      </label>
      {okunan.length > 0 && <><h2>Katalogdan okunan ürünler</h2><ul className="kataloglar">
        {okunan.map((u) => <li key={u.id}><button onClick={() => setSecilen(u)}><strong>{u.ad}</strong><span>{u.katalog}</span></button></li>)}
      </ul></>}
    </>
  )
}

function OrnekUrunEkle() {
  const { urunler } = useDurum()
  const [secilen, setSecilen] = useState<Urun | null>(null)
  const [okunuyor, setOkunuyor] = useState(false)
  const [dosya, setDosya] = useState('')

  function sec(u: Urun) {
    setSecilen(u); setOkunuyor(true)
    setTimeout(() => setOkunuyor(false), 1400)
  }
  if (secilen && okunuyor) return (
    <section className="bekle" role="status">
      <Cizim urun={secilen.id} />
      <h1>Katalog okunuyor</h1><p>{secilen.katalog}, {secilen.sayfa} sayfa</p><div className="ilerleme"><i /></div>
    </section>
  )
  if (secilen) return <UrunFormu urun={secilen} />

  return (
    <>
      <Baslik alt="Kataloğunuzu yükleyin. Ürün bilgileri otomatik doldurulur, siz kontrol edip onaylarsınız.">Hangi ürününüzü yurt dışına satmak istiyorsunuz?</Baslik>
      <h2>Örnek bir katalog seçin</h2>
      <ul className="kataloglar">
        {URUNLER.map((u) => {
          const var_ = urunler.some((k) => k.id === u.id)
          return (
            <li key={u.id}>
              <button disabled={var_} onClick={() => sec(u)}>
                <Cizim urun={u.id} /><strong>{u.ad}</strong><span>{var_ ? 'Ürünlerinize eklendi' : `${u.katalog}, ${u.sayfa} sayfa`}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <label className="yukle" htmlFor="katalog-dosya">
        <strong>Kendi kataloğunuz</strong>
        <span>{dosya ? `“${dosya}” seçildi. Prototip dosyayı okumaz ve hiçbir yere göndermez. Devam etmek için yukarıdaki örneklerden birini seçin.` : 'Gerçek üründe PDF dosyanızı buradan yükleyeceksiniz.'}</span>
        <span className="dosya-sec">Dosya seç</span>
        <input className="gizli" id="katalog-dosya" type="file" accept="application/pdf" onChange={(e) => setDosya(e.target.files?.[0]?.name ?? '')} />
      </label>
    </>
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
  const [hsOnay, setHsOnay] = useState(eski?.hsOnay ?? false)
  const [degerler, setDegerler] = useState<Record<string, string>>(eski?.degerler ?? Object.fromEntries(urun.ozellikler.map((o) => [o.id, o.deger])))

  function kaydet() {
    const yeni = { id: urun.id, ad: ad.trim(), kullanim, hsOnay, degerler, ...(GERCEK && { tanim: urun }) }
    guncelle((d) => ({ urunler: eski ? d.urunler.map((k) => (k.id === urun.id ? yeni : k)) : [...d.urunler, yeni], secili: urun.id, okunan: d.okunan.filter((u) => u.id !== urun.id) }))
    git(eski ? 'urunler' : 'pazar')
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); kaydet() }}>
      <Baslik alt={`Bu bilgiler ${urun.katalog} dosyasından çıkarıldı. Yanlış olanı düzeltin, sonra onaylayın.`}>Ürün bilgilerini kontrol edin</Baslik>
      <div className="iki">
        <div className="form">
          <label htmlFor="urun-ad">Ürün adı<input id="urun-ad" required value={ad} onChange={(e) => setAd(e.target.value)} /></label>
          <label htmlFor="urun-kullanim">Ne işe yarar, kim satın alır?<textarea id="urun-kullanim" rows={3} value={kullanim} onChange={(e) => setKullanim(e.target.value)} /></label>
          <fieldset>
            <legend>Teknik özellikler</legend>
            {urun.ozellikler.map((o) => (
              <label key={o.id} htmlFor={`oz-${o.id}`} className="satir">
                <span>{o.ad}<small>{o.sayfa ? `Katalog, sayfa ${o.sayfa}` : o.deger ? 'Sayfası belirlenemedi' : 'Katalogda bulunamadı'}</small></span>
                <input id={`oz-${o.id}`} value={degerler[o.id] ?? ''} placeholder="Boş kalırsa bilinmiyor sayılır" onChange={(e) => setDegerler({ ...degerler, [o.id]: e.target.value })} />
              </label>
            ))}
          </fieldset>
        </div>
        <aside>
          <div className="levha"><Cizim urun={urun.id} /></div>
          <label className="onay" htmlFor="hs-onay">
            <input id="hs-onay" type="checkbox" checked={hsOnay} onChange={(e) => setHsOnay(e.target.checked)} />
            <span><strong>HS kodu {urun.hs} doğru</strong>{urun.hsAd}. Bu kod bir tahmindir. {!GERCEK && 'Onaylamazsanız ülkeler puanla sıralanmaz. '}Emin değilseniz gümrük müşavirinize sorun.</span>
          </label>
          <button type="submit">{eski ? 'Değişiklikleri kaydet' : 'Ürünü onayla'}</button>
        </aside>
      </div>
    </form>
  )
}
