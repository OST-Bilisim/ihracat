import { useEffect, useState } from 'react'
import { Cizim } from './Cizim'
import { Baslik, Bilgi, Bilinmiyor } from './ortak'
import { ARAMA_VAR, git, guncelle, KULLANICI, urunBul, useDurum } from './durum'
import { PdfBaglanti, pdfVar } from './pdf'
import { katalogYukle, useSunucu } from './sunucu'
import { URUNLER, type Model, type Urun, type UrunId } from './veri'

/** "9 model, sayfa 1" gibi kısa künye */
const kunye = (u: { modeller?: Model[]; sayfalar?: number[] }) => {
  const s = u.sayfalar ?? [], sayfa = s.length && s.at(-1)! - s[0] === s.length - 1 && s.length > 1 ? `${s[0]}–${s.at(-1)}` : s.join(', ')
  return [(u.modeller?.length ?? 0) > 1 && `${u.modeller!.length} model`, sayfa && `sayfa ${sayfa}`].filter(Boolean).join(', ')
}

export function Urunler() {
  const { urunler, okunan } = useDurum()
  return (
    <>
      <Baslik yan={<a className="dugme" href="#urun-ekle">Ürün ekle</a>}>Ürünlerim</Baslik>
      {urunler.length === 0 && <section className="bos"><h2>Henüz ürün eklemediniz</h2><p>Alıcı arayabilmek için önce bir ürününüzü tanıtın. Katalogdaki bilgiler sizin için doldurulur.</p><a className="dugme" href="#urun-ekle">İlk ürünü ekle</a></section>}
      {okunan.length > 0 && <p className="uyari">Kataloğunuzdan okunan {okunan.length} ürün onayınızı bekliyor. <a href="#urun-ekle">Ürünleri kontrol edin</a></p>}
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
                  {(u.modeller?.length ?? 0) > 1 && <Bilgi ad="Modeller">{u.modeller!.length} model ({u.modeller![0].ad} – {u.modeller!.at(-1)!.ad})</Bilgi>}
                  {u.ozellikler.slice(0, 8).map((o) => <Bilgi key={o.id} ad={o.ad}>{k.degerler[o.id] || <Bilinmiyor />}</Bilgi>)}
                </dl>
                {k.alici && <p><strong>Olası alıcılar (öneri):</strong> {k.alici}</p>}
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
  const { okuma, paketGerek } = useSunucu()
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
      {hata && <p className="uyari" role="alert">{hata}{paketGerek && <> <a href="#paket">Paketleri gör</a></>}</p>}
      {okunan.length > 0 && <><h2>Kataloğunuzdan okunan ürünler</h2><p>Her ürünü açıp kontrol edin, sonra onaylayın. Aynı ürünün modelleri o ürünün içinde tablo olarak durur.</p><ul className="kataloglar">
        {okunan.map((u) => <li key={u.id}><button onClick={() => setSecilen(u)}><Cizim urun={u.id} /><strong>{u.ad}</strong><span>{kunye(u) || u.katalog}</span></button>
          <button className="metin" onClick={() => guncelle((d) => ({ okunan: d.okunan.filter((x) => x.id !== u.id) }))}>Listeden çıkar</button></li>)}
      </ul></>}
      {KULLANICI ? (
        <label className="yukle" htmlFor="katalog-dosya">
          <strong>Kendi kataloğunuz</strong>
          <span>PDF, en çok 20 MB. Dosya kendi sunucumuzda, açık kaynak yapay zekâ ile okunur; başka bir şirkete gönderilmez ve saklanmaz.</span>
          <span className="dosya-sec">PDF seç</span>
          <input className="gizli" id="katalog-dosya" type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) yukle(f) }} />
        </label>
      ) : <p className="ipucu">Kendi kataloğunuzu okutmak için <a href="https://ihracatofisim.com">ihracatofisim.com</a> adresinde giriş yapın.</p>}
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
      <p>{okuma.ad}, {Math.max(0, Math.round((simdi - okuma.basladi) / 1000))} saniye geçti. Birkaç dakika sürebilir. Sayfadan ayrılabilirsiniz, okuma sürer ve sonuç burada görünür.</p>
      {okuma.urunler.map((u, i) => (
        <div className="bulunan" key={i}><h2>{u.ad}</h2>{kunye(u) && <p>{kunye(u)}</p>}
          <dl className="ozellik">{u.ozellikler.slice(0, 6).map((o) => <Bilgi key={o.ad} ad={o.ad}>{o.deger}</Bilgi>)}</dl></div>
      ))}
    </section>
  )
}

export function UrunDuzenle({ id }: { id: UrunId }) {
  return <UrunFormu urun={urunBul(id)} />
}

function ModelTablosu({ modeller, degistir }: { modeller: Model[]; degistir: (m: Model[]) => void }) {
  const adlar = [...new Set(modeller.flatMap((m) => Object.keys(m.degerler)))]
  const yaz = (i: number, ad: string, deger: string) => degistir(modeller.map((m, n) => (n === i ? { ...m, degerler: { ...m.degerler, [ad]: deger } } : m)))
  return (
    <section className="modeller">
      <h2>Modeller ({modeller.length})</h2>
      <p>Her satır bir modeldir. Boş hücre, katalogda o model için değer bulunmadığını gösterir. Hücreye basıp düzeltebilirsiniz.</p>
      <div className="kaydir" tabIndex={0} role="region" aria-label="Model tablosu">
        <table>
          <thead><tr><th scope="col">Model</th>{adlar.map((a) => <th key={a} scope="col">{a}</th>)}</tr></thead>
          <tbody>{modeller.map((m, i) => (
            <tr key={i}><th scope="row">{m.ad}</th>{adlar.map((a) => <td key={a}><input aria-label={`${m.ad}, ${a}`} size={Math.min(28, Math.max(6, (m.degerler[a] ?? '').length))} value={m.degerler[a] ?? ''} onChange={(e) => yaz(i, a, e.target.value)} /></td>)}</tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
}

function UrunFormu({ urun }: { urun: Urun }) {
  const { urunler } = useDurum()
  const eski = urunler.find((k) => k.id === urun.id)
  const [ad, setAd] = useState(eski?.ad ?? urun.ad)
  const [kullanim, setKullanim] = useState(eski?.kullanim ?? urun.kullanim)
  const kendi = !URUNLER.some((u) => u.id === urun.id)
  const [hs, setHs] = useState(urun.hs)
  const [hsOnay, setHsOnay] = useState(eski?.hsOnay ?? Boolean(kendi && urun.hs && !urun.hsOneri))
  const [alici, setAlici] = useState(eski?.alici ?? urun.alici ?? '')
  const [modeller, setModeller] = useState(urun.modeller ?? [])
  const [degerler, setDegerler] = useState<Record<string, string>>(eski?.degerler ?? Object.fromEntries(urun.ozellikler.map((o) => [o.id, o.deger])))

  function kaydet() {
    const yeni = { id: urun.id, ad: ad.trim(), kullanim, alici: alici.trim(), hsOnay: hsOnay && Boolean(hs.trim()), degerler, ...(kendi && { tanim: { ...urun, hs: hs.trim(), hsOneri: urun.hsOneri && hs.trim() === urun.hs, modeller } }) }
    guncelle((d) => ({ urunler: eski ? d.urunler.map((k) => (k.id === urun.id ? yeni : k)) : [...d.urunler, yeni], secili: urun.id, okunan: d.okunan.filter((u) => u.id !== urun.id) }))
    git(eski || (kendi && !ARAMA_VAR) ? 'urunler' : 'pazar')
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); kaydet() }}>
      <Baslik alt={<>Bu bilgiler {urun.katalog} dosyasından çıkarıldı. {pdfVar(urun.id) && <>Karşılaştırmak için <PdfBaglanti urun={urun.id}>PDF’i açın</PdfBaglanti> ya da sayfa numarasına basın. </>}Yanlış olanı düzeltin, sonra onaylayın.</>}>Ürün bilgilerini kontrol edin</Baslik>
      {kendi && Boolean(urun.elenen) && <p className="ipucu">Yapay zekânın yazdığı {urun.elenen} değer PDF’te bulunamadığı için buraya konmadı.</p>}
      <div className="iki">
        <div className="form">
          <label htmlFor="urun-ad">Ürün adı<input id="urun-ad" required value={ad} onChange={(e) => setAd(e.target.value)} /></label>
          <label htmlFor="urun-kullanim">{kendi ? 'Ne işe yarar?' : 'Ne işe yarar, kim satın alır?'}<textarea id="urun-kullanim" rows={3} value={kullanim} placeholder={kendi ? 'Katalogda kullanım bilgisi bulunamadı. Bir cümleyle yazın.' : undefined} onChange={(e) => setKullanim(e.target.value)} /></label>
          {kendi && <label htmlFor="urun-alici">Kim satın alabilir?<textarea id="urun-alici" rows={6} value={alici} placeholder="Alıcı sektörlerini ve firma türlerini yazın" onChange={(e) => setAlici(e.target.value)} />
            {urun.alici && <small className="oneri">Öneri: ürün türüne ve kullanım yerine göre hazırlandı, katalogda yazmaz. Size uymayanı silin.</small>}</label>}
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
          {kendi ? (<>
            <label htmlFor="hs-kodu">HS kodu<input id="hs-kodu" value={hs} maxLength={20} placeholder="Örneğin 8414.59" onChange={(e) => { setHs(e.target.value); setHsOnay(false) }} />
              {!urun.hs ? <small>Katalogda yazmıyor ve ürün türünden bir öneri çıkarılamadı. Bilmiyorsanız boş bırakın, gümrük müşavirinize sorun.</small>
                : !urun.hsOneri ? <small>Katalogda yazan kod.</small>
                  : hs.trim() === urun.hs && <small className="oneri"><strong>Öneri, kontrol edin.</strong> {urun.hsAd}. Kod katalogda yazmıyor, ürün türüne göre önerildi. Kesin kod için gümrük müşavirinize sorun.</small>}</label>
            {hs.trim() && <label className="onay" htmlFor="hs-onay"><input id="hs-onay" type="checkbox" checked={hsOnay} onChange={(e) => setHsOnay(e.target.checked)} /><span>HS kodunu kontrol ettim, doğru.</span></label>}
          </>) : (
            <label className="onay" htmlFor="hs-onay">
              <input id="hs-onay" type="checkbox" checked={hsOnay} onChange={(e) => setHsOnay(e.target.checked)} />
              <span><strong>HS kodu {urun.hs} doğru</strong>{urun.hsAd}. Bu kod bir tahmindir. Onaylamazsanız ülkeler puanla sıralanmaz. Emin değilseniz gümrük müşavirinize sorun.</span>
            </label>
          )}
          <button type="submit">{eski ? 'Değişiklikleri kaydet' : 'Ürünü onayla'}</button>
        </aside>
      </div>
      {modeller.length > 1 && <ModelTablosu modeller={modeller} degistir={setModeller} />}
    </form>
  )
}
