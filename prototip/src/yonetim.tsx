import { StrictMode, useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-ext-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-ext-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/barlow-semi-condensed/latin-ext-700.css'
import logo from '../../marka/logo-arayuz.svg?raw'
import './stil.css'
import './yonetim.css'
import { Baslik } from './ortak'

// İhracat Ofisim ekibinin müşterileri izlediği panel. Portaldan ayrı bir sayfadır.
interface Musteri { id: string; firma: string; ad: string; eposta: string; telefon: string; kayit: number; ilgi: string | null; adim: number; sonHareket: number; dogrulandi: boolean; ticari: boolean; test: boolean; paket: string; suresiDoldu: boolean; bitis: number | null; takip: { asama: string; sorumlu: string; hatirlat: string }; neden: string; acil: boolean; secim: string | null }
interface Odeme { no: string; hesap: string; firma: string; eposta: string; t: number; paket: string; donem: 'ay' | 'yil'; net: number; kdv: number; toplam: number; indirim: number; fatura: { unvan: string; vergiDairesi: string; vergiNo: string; adres: string }; test: boolean; durum: 'bekliyor' | 'odendi' | 'basarisiz' | 'incele' | 'iade'; sonuc?: string; faturaNo?: string }
interface Sinir { katalog: number; arastirma: number; kisi: number }
interface Veri { ben: string; rol: 'yonetici' | 'ekip'; adimlar: string[]; asamalar: string[]; bugun: string; paketler: Record<string, string>; sinirlar: Record<string, Sinir>; musteriler: Musteri[]; odemeler: Odeme[]; ekip: { id: string; ad: string; rol: string }[]; kurulum: { eposta: boolean; odeme: 'yok' | 'deneme' | 'canli'; eksik: string[]; posta: { bekleyen: number; hata: { t: number; neden: string } | null; giden: number | null; gitmeyen: { kime: string; neden: string }[] } }; ayar?: Ayar }
interface Ayar { bildirim: string; olcum: { etiket: string; kayit: string; satis: string; acik: boolean } | null; olcumMetni: boolean; tesekkur: { kayit: string; satis: string }; denendi: boolean; paytr: { kayitli: boolean; sunucudan: boolean; canli: boolean }; posta: { sunucu: string; port: number; kullanici: string; gonderen: string; yerel: boolean } | null }
interface Detay extends Musteri { hak: { ad: string; sinir: Sinir; kullanilan: { katalog: number; arastirma: number } }; fatura: Odeme['fatura'] | null; indirim: { yuzde: number; bitis: number } | null; adlar: Record<string, string>; notlar: { t: number; kim: string; metin: string }[]; olaylar: { t: number; tur: string; detay: string; kim: string }[]; uyeler: { id: string; ad: string; eposta: string; yetki: string; sonGiris: number | null }[]; odemeler: Odeme[] }

const OLAY: Record<string, string> = {
  kayit: 'Kayıt oldu', dogrulandi: 'E-postası doğrulandı', giris: 'Giriş yaptı', katalog: 'Katalog yükledi', 'katalog-bitti': 'Katalog okundu', 'katalog-hata': 'Katalog okunamadı', urun: 'Ürün onayladı', arastirma: 'Araştırma başlattı', 'arastirma-bitti': 'Araştırma bitti', 'arastirma-hata': 'Araştırma hata verdi',
  karne: 'Firma karnesi inceledi', takip: 'Firmaları takibe aldı', 'paket-inceledi': 'Paketleri inceledi', talep: 'Dönüş istedi', deneme: 'Ücretsiz denemeyi başlattı', 'odeme-basladi': 'Ödeme sayfasını açtı', 'odeme-tamam': 'Ödeme yaptı', 'odeme-hata': 'Ödeme tamamlanmadı', 'paket-acildi': 'Paketi açıldı', sinir: 'Sınıra takıldı', davet: 'Ekip arkadaşını davet etti', katildi: 'Ekibe yeni kişi katıldı', hatirlatma: 'Hatırlatma gönderildi', eposta: 'E-posta gönderildi',
}
const DURUM = { bekliyor: 'Sonuç bekleniyor', odendi: 'Ödendi', basarisiz: 'Tamamlanmadı', incele: 'İncelenmeli', iade: 'Geri verildi' }
const tl = (k: number) => `${(k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL`
const gun = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
const an = (t: number) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
function once(t: number) {
  const dk = Math.round((Date.now() - t) / 60_000)
  return dk < 2 ? 'az önce' : dk < 60 ? `${dk} dakika önce` : dk < 1440 ? `${Math.round(dk / 60)} saat önce` : dk < 1440 * 14 ? `${Math.round(dk / 1440)} gün önce` : gun(t)
}
async function cagir<T>(yol: string, v?: object): Promise<T> {
  const y = await fetch(`/api/yonetim${yol}`, v && { method: 'POST', body: JSON.stringify(v) }).catch(() => { throw new Error('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.') })
  if (y.status === 401) location.href = '/giris'
  const c = await y.json().catch(() => ({}))
  if (!y.ok) throw new Error(c.hata ?? 'Beklenmeyen bir hata oluştu.')
  return c as T
}
/** Düğme ve formların ortak davranışı: gönderir, hatayı gösterir, listeyi yeniler. */
function useIslem(yenile: () => void) {
  const [hata, setHata] = useState(''), [suruyor, setSuruyor] = useState(false)
  const yap = async <T,>(yol: string, v: object): Promise<T | null> => { setHata(''); setSuruyor(true); try { const c = await cagir<T>(yol, v); yenile(); return c } catch (e) { setHata((e as Error).message); return null } finally { setSuruyor(false) } }
  return { yap, suruyor, Hata: hata ? <p className="uyari" role="alert">{hata}</p> : null }
}
function Eminmi({ children, soru, onay }: { children: ReactNode; soru: string; onay: () => void }) {
  const [ac, setAc] = useState(false)
  return ac ? <div className="dugmeler"><span>{soru}</span><button type="button" className="ikincil" onClick={() => { setAc(false); onay() }}>Evet</button><button type="button" className="metin" onClick={() => setAc(false)}>Vazgeç</button></div> : <button type="button" className="metin" onClick={() => setAc(true)}>{children}</button>
}

const MENU = [['bugun', 'Bugün'], ['musteriler', 'Müşteriler'], ['odemeler', 'Ödemeler'], ['ayarlar', 'Ayarlar']] as const
function Panel() {
  const [sayfa, setSayfa] = useState(() => location.hash.slice(1) || 'bugun'), [v, setV] = useState<Veri | null>(null), [hata, setHata] = useState('')
  const yenile = useCallback(() => cagir<Veri>('').then((x) => { setV(x); setHata('') }, (e: Error) => setHata(e.message)), [])
  useEffect(() => {
    yenile()
    const f = () => { setSayfa(location.hash.slice(1) || 'bugun'); scrollTo(0, 0); yenile() }, z = setInterval(() => { if (!document.hidden) yenile() }, 60_000)
    addEventListener('hashchange', f)
    return () => { removeEventListener('hashchange', f); clearInterval(z) }
  }, [yenile])
  const etkin = sayfa.startsWith('musteri-') ? 'musteriler' : sayfa
  const sayi: Record<string, number> = v ? { bugun: v.musteriler.filter((m) => m.neden && !m.test).length, odemeler: v.odemeler.filter((o) => !o.test && (o.durum === 'incele' || (o.durum === 'odendi' && !o.faturaNo))).length } : {}
  return (
    <div className="kabuk">
      <div className="yan">
        <a className="marka" href="#bugun" aria-label="İhracat Ofisim yönetim paneli" dangerouslySetInnerHTML={{ __html: logo }} />
        <nav aria-label="Ana menü">{MENU.map(([id, ad]) => <a key={id} href={`#${id}`} aria-current={etkin === id ? 'page' : undefined}>{ad}{sayi[id] ? <b>{sayi[id]}</b> : null}</a>)}</nav>
      </div>
      <div className="govde-alan">
        <div className="ornek"><span>Yönetim paneli</span><div><a className="metin dugme" href="/">Portala geç</a><form method="post" action="/cikis"><button className="metin">Çıkış yap</button></form></div></div>
        {hata && <p className="uyari kayit" role="alert">{hata}</p>}
        {v && v.kurulum.odeme !== 'canli' && <p className="uyari kayit">Satış kapalı: müşteriler şu an paket alamıyor. {v.rol === 'yonetici' ? <a href="#ayarlar">{v.kurulum.odeme === 'yok' ? 'PayTR bilgilerini girin' : 'Ayarlar’dan canlı satışı açın'}</a> : 'Yöneticiye haber verin.'}</p>}
        {v && (!v.kurulum.eposta || v.kurulum.posta.hata) && <p className="uyari kayit" role="alert">E-postalar gitmiyor{v.kurulum.posta.bekleyen > 0 && `, ${v.kurulum.posta.bekleyen} e-posta bekliyor`}. {!v.kurulum.eposta ? 'Üyeler hoş geldiniz ve şifre yenileme e-postalarını alamıyor.' : v.kurulum.posta.hata!.neden} {v.rol === 'yonetici' ? <a href="#ayarlar">{v.kurulum.eposta ? 'E-posta ayarını kontrol edin' : 'E-posta bilgilerini girin'}</a> : 'Yöneticiye haber verin.'}</p>}
        <main key={sayfa}>{!v ? <p>Yükleniyor…</p> : sayfa.startsWith('musteri-') ? <MusteriSayfasi id={sayfa.slice(8)} v={v} yenile={yenile} /> : sayfa === 'musteriler' ? <Musteriler v={v} /> : sayfa === 'odemeler' ? <Odemeler v={v} yenile={yenile} /> : sayfa === 'ayarlar' ? <Ayarlar v={v} yenile={yenile} /> : <Bugun v={v} />}</main>
      </div>
    </div>
  )
}

function Bugun({ v }: { v: Veri }) {
  const liste = v.musteriler.filter((m) => m.neden && !m.test).sort((a, b) => Number(b.acil) - Number(a.acil)), gercek = v.musteriler.filter((m) => !m.test), hafta = Date.now() - 7 * 864e5
  const ciro = v.odemeler.filter((o) => o.durum === 'odendi' && !o.test && new Date(o.t).toLocaleDateString('sv-SE').slice(0, 7) === v.bugun.slice(0, 7)).reduce((t, o) => t + o.net, 0)
  return (
    <>
      <Baslik alt="Müşteriyle görüşüp not ya da aşama girince buradan düşer, yeni bir gelişme olunca geri gelir.">Bugün ilgilenilecekler</Baslik>
      <dl className="sayilar"><div><dt>Son 7 günde kayıt</dt><dd>{gercek.filter((m) => m.kayit > hafta).length}</dd></div><div><dt>Paketi süren müşteri</dt><dd>{gercek.filter((m) => m.paket !== 'deneme').length}</dd></div><div><dt>Bu ay online satış, KDV hariç</dt><dd>{(ciro / 100).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL</dd></div></dl>
      {liste.length === 0 ? <section className="bos"><h2>Bekleyen iş yok</h2><p>{gercek.length ? 'Yeni satış ya da takılan müşteri olunca burada görünür.' : 'Henüz kayıt olan müşteri yok.'}</p></section>
        : <ul className="is">{liste.map((m) => <li key={m.id} className={m.acil ? 'acil' : ''}><div><h2><a href={`#musteri-${m.id}`}>{m.firma}</a></h2><p>{m.ad}, {v.adimlar[m.adim]?.toLocaleLowerCase('tr')}, {once(m.sonHareket)}</p></div><p className="neden-yazi">{m.neden}</p><a className="dugme ikincil" href={`tel:${m.telefon.replace(/[^\d+]/g, '')}`}>{m.telefon}</a></li>)}</ul>}
    </>
  )
}

function Musteriler({ v }: { v: Veri }) {
  const [ara, setAra] = useState(''), [adim, setAdim] = useState(-1), [paket, setPaket] = useState(''), [sorumlu, setSorumlu] = useState('')
  const gercek = v.musteriler.filter((m) => !m.test), kucuk = ara.toLocaleLowerCase('tr')
  const liste = v.musteriler.filter((m) => (adim < 0 || m.adim === adim) && (!paket || m.paket === paket) && (!sorumlu || m.takip.sorumlu === (sorumlu === '-' ? '' : sorumlu)) && [m.firma, m.ad, m.eposta, m.telefon].join(' ').toLocaleLowerCase('tr').includes(kucuk))
  return (
    <>
      <Baslik alt="Her sütun, müşterinin geldiği son adımı gösterir. Bir adıma basınca orada kalanlar listelenir.">Müşteriler</Baslik>
      <div className="huni" role="group" aria-label="Geldiği adım">{v.adimlar.map((ad, i) => <button key={ad} aria-pressed={adim === i} onClick={() => setAdim(adim === i ? -1 : i)}><span>{ad}</span><b>{gercek.filter((m) => m.adim === i).length}</b></button>)}</div>
      <div className="ust">
        <label className="ara" htmlFor="ara">Ara<input id="ara" type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Firma, kişi, telefon" /></label>
        <label htmlFor="s-paket">Paket<select id="s-paket" value={paket} onChange={(e) => setPaket(e.target.value)}><option value="">Hepsi</option>{Object.entries(v.paketler).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select></label>
        <label htmlFor="s-sorumlu">Sorumlu<select id="s-sorumlu" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}><option value="">Hepsi</option><option value="-">Atanmamış</option>{v.ekip.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}</select></label>
      </div>
      {liste.length === 0 ? <p className="ipucu">Bu ölçütlere uyan müşteri yok.</p> : <div className="tablo"><table>
        <thead><tr><th>Müşteri</th><th>Geldiği adım</th><th>Son hareket</th><th>Paket</th><th>Görüşme</th></tr></thead>
        <tbody>{liste.map((m) => <tr key={m.id}>
          <td><a href={`#musteri-${m.id}`}>{m.firma}</a><small>{m.ad}, {m.telefon}{m.test && ', deneme hesabı'}{!m.dogrulandi && ', e-posta doğrulanmadı'}</small></td>
          <td><span className="yol" aria-hidden="true">{v.adimlar.map((a, i) => <i key={a} className={i <= m.adim ? 'dolu' : ''} />)}</span>{v.adimlar[m.adim]}</td>
          <td>{once(m.sonHareket)}<small>Kayıt: {gun(m.kayit)}</small></td>
          <td>{m.secim ? 'Paketi yok' : v.paketler[m.paket]}{m.suresiDoldu ? <small>Süresi doldu</small> : m.bitis && m.paket !== 'deneme' ? <small>{gun(m.bitis)} bitiyor</small> : m.secim ? <small>{v.paketler[m.secim]} seçti, ödemedi</small> : m.ilgi && <small>{v.paketler[m.ilgi]} ile ilgileniyor</small>}</td>
          <td>{m.takip.asama}<small>{v.ekip.find((k) => k.id === m.takip.sorumlu)?.ad ?? 'Sorumlu yok'}</small></td></tr>)}</tbody></table></div>}
    </>
  )
}

function MusteriSayfasi({ id, v, yenile }: { id: string; v: Veri; yenile: () => void }) {
  const [d, setD] = useState<Detay | null>(null), [yok, setYok] = useState(''), [not, setNot] = useState(''), [baglanti, setBaglanti] = useState('')
  const [takip, setTakip] = useState<Musteri['takip'] | null>(null), [paket, setPaket] = useState({ paket: 'basic', ay: 1 }), [indirim, setIndirim] = useState({ yuzde: 50, ay: 6 }), [uzat, setUzat] = useState(7)
  const al = useCallback(() => { cagir<Detay>(`/musteri/${id}`).then((x) => { setD(x); setTakip((t) => t ?? x.takip) }, (e: Error) => setYok(e.message)) }, [id])
  useEffect(al, [al])
  const { yap, suruyor, Hata } = useIslem(() => { al(); yenile() })
  if (yok) return <><Baslik>Müşteri</Baslik><p className="uyari">{yok}</p><a href="#musteriler">Müşterilere dön</a></>
  if (!d || !takip) return <p>Yükleniyor…</p>
  const yol = `/musteri/${id}`, yonetici = v.rol === 'yonetici', ad = (k: string) => d.adlar[k] ?? 'Eski kullanıcı'
  const gecmis = [...d.olaylar.map((o) => ({ ...o, not: false })), ...d.notlar.map((n) => ({ t: n.t, kim: n.kim, tur: '', detay: n.metin, not: true }))].sort((a, b) => b.t - a.t)
  const birak = (is: () => void) => (e: FormEvent) => { e.preventDefault(); is() }
  return (
    <>
      <Baslik alt={<>{d.ad}, <a href={`tel:${d.telefon.replace(/[^\d+]/g, '')}`}>{d.telefon}</a>, <a href={`mailto:${d.eposta}`}>{d.eposta}</a></>} yan={<a href="#musteriler">Müşterilere dön</a>}>{d.firma}</Baslik>
      {d.neden && <p className="uyari">{d.neden}</p>}{Hata}
      {!d.dogrulandi && <div className="dugmeler"><span>E-posta adresi doğrulanmadı. Müşteri yine de portalı kullanabilir.</span><button disabled={suruyor} onClick={() => yap(yol, { islem: 'onayla' })}>Doğrulandı say</button></div>}
      <div className="iki genis-yan">
        <div>
          <form className="form" onSubmit={birak(async () => { if (await yap(yol, { islem: 'not', metin: not })) setNot('') })}>
            <label htmlFor="not">Görüşme notu<textarea id="not" rows={3} maxLength={2000} required value={not} onChange={(e) => setNot(e.target.value)} placeholder="Ne konuşuldu, ne istedi?" /></label>
            <div className="dugmeler" style={{ marginTop: 10 }}><button disabled={suruyor}>Notu kaydet</button></div>
          </form>
          <section><h2>Ne yaptı?</h2>
            <ol className="gecmis genislik">{gecmis.map((o, i) => <li key={i} className={o.not ? 'not-satiri' : /hata|sinir/.test(o.tur) ? 'kotu' : ''}><time dateTime={new Date(o.t).toISOString()}>{an(o.t)}</time><div>{o.not ? <p>{o.detay}</p> : <><b>{OLAY[o.tur] ?? o.tur}</b>{o.detay && <> {o.detay}</>}</>}{(o.not || (o.kim !== id && o.kim !== 'sistem')) && <small className="kucuk"> {ad(o.kim)}</small>}</div></li>)}</ol>
          </section>
        </div>
        <aside>
          <form onSubmit={birak(() => yap(yol, { islem: 'takip', ...takip }))}>
            <h2>Görüşme durumu</h2>
            <label htmlFor="asama">Aşama<select id="asama" value={takip.asama} onChange={(e) => setTakip({ ...takip, asama: e.target.value })}>{v.asamalar.map((a) => <option key={a}>{a}</option>)}</select></label>
            <label htmlFor="sorumlu">Sorumlu<select id="sorumlu" value={takip.sorumlu} onChange={(e) => setTakip({ ...takip, sorumlu: e.target.value })}><option value="">Atanmamış</option>{v.ekip.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}</select></label>
            <label htmlFor="hatirlat">Yeniden ara<input id="hatirlat" type="date" min={v.bugun} value={takip.hatirlat} onChange={(e) => setTakip({ ...takip, hatirlat: e.target.value })} /></label>
            <button disabled={suruyor}>Kaydet</button>
          </form>
          <form onSubmit={birak(() => yap(yol, { islem: 'paket', ...paket }))}>
            <h2>Paket</h2>
            <dl><div><dt>Şu an</dt><dd>{d.secim ? `${v.paketler[d.secim]} seçti, ödeme bekleniyor` : d.hak.ad}{d.suresiDoldu ? `, ${v.paketler[d.paket]} süresi doldu` : d.bitis && d.paket !== 'deneme' ? `, ${gun(d.bitis)} tarihine kadar` : ''}</dd></div><div><dt>Kullanım</dt><dd>{d.hak.kullanilan.katalog} / {d.hak.sinir.katalog} katalog, {d.hak.kullanilan.arastirma} / {d.hak.sinir.arastirma} araştırma</dd></div></dl>
            <p className="kucuk">Faturayla satışta paketi buradan açın. Aynı paket süreye eklenir.</p>
            <div className="uclu"><label htmlFor="p-paket">Paket<select id="p-paket" value={paket.paket} onChange={(e) => setPaket({ ...paket, paket: e.target.value })}>{Object.entries(v.paketler).filter(([k]) => k !== 'deneme').map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></label><label htmlFor="p-ay">Ay<input id="p-ay" type="number" min={1} max={36} value={paket.ay} onChange={(e) => setPaket({ ...paket, ay: e.target.valueAsNumber })} /></label><button disabled={suruyor}>Aç</button></div>
            {d.paket !== 'deneme' && <div className="uclu"><label htmlFor="p-uzat">Süreyi uzat (gün)<input id="p-uzat" type="number" min={1} max={90} value={uzat} onChange={(e) => setUzat(e.target.valueAsNumber)} /></label><span /><button type="button" className="ikincil" disabled={suruyor} onClick={() => yap(yol, { islem: 'uzat', gun: uzat })}>Uzat</button></div>}
            {yonetici && d.paket !== 'deneme' && <Eminmi soru="Paket şimdi bitsin mi?" onay={() => yap(yol, { islem: 'paket-bitir' })}>Paketi bitir</Eminmi>}
          </form>
          <form onSubmit={birak(() => yap(yol, { islem: 'indirim', ...indirim }))}>
            <h2>İndirim</h2><p className="kucuk">{d.indirim ? `Aylık alımda %${d.indirim.yuzde}, ${gun(d.indirim.bitis)} tarihine kadar.` : 'Tanımlı indirim yok. Yalnızca aylık alımda uygulanır.'}</p>
            <div className="uclu"><label htmlFor="i-yuzde">Yüzde<input id="i-yuzde" type="number" min={0} max={90} value={indirim.yuzde} onChange={(e) => setIndirim({ ...indirim, yuzde: e.target.valueAsNumber })} /></label><label htmlFor="i-ay">Kaç ay<input id="i-ay" type="number" min={1} max={12} value={indirim.ay} onChange={(e) => setIndirim({ ...indirim, ay: e.target.valueAsNumber })} /></label><button className="ikincil" disabled={suruyor}>Tanımla</button></div>
          </form>
          <section><h2>Hesap</h2>
            <dl><div><dt>Kullanıcılar</dt>{d.uyeler.map((u) => <dd key={u.id}>{u.ad}{u.yetki !== 'sahip' && `, ${u.eposta}`} <small className="kucuk">{u.sonGiris ? `son giriş ${once(u.sonGiris)}` : 'hiç girmedi'}</small></dd>)}</div>
              <div><dt>Tanıtım iletisi izni</dt><dd>{d.ticari ? 'Var' : 'Yok, kampanya için aramayın ve yazmayın'}</dd></div>
              {d.fatura && <div><dt>Fatura bilgisi</dt><dd>{d.fatura.unvan}, {d.fatura.vergiDairesi} {d.fatura.vergiNo}, {d.fatura.adres}</dd></div>}</dl>
            {yonetici && <><label className="onay" htmlFor="test"><input id="test" type="checkbox" checked={d.test} onChange={(e) => yap(yol, { islem: 'test', deger: e.target.checked })} /><span>Bizim deneme hesabımız. Sayılara katılmaz.</span></label>
              <button type="button" className="metin" onClick={async () => { const c = await yap<{ baglanti: string }>(yol, { islem: 'sifre' }); if (c) setBaglanti(c.baglanti) }}>Şifre yenileme bağlantısı oluştur</button>
              {baglanti && <input readOnly aria-label="Şifre yenileme bağlantısı" value={baglanti} onFocus={(e) => e.target.select()} />}
              <Eminmi soru="Bütün kayıtları silinsin mi? Geri alınamaz." onay={async () => { if (await yap(yol, { islem: 'sil' })) location.hash = 'musteriler' }}>Müşteriyi sil</Eminmi></>}
          </section>
        </aside>
      </div>
      {d.odemeler.length > 0 && <section><h2>Ödemeleri</h2><OdemeTablosu v={v} liste={d.odemeler} yap={yap} /></section>}
    </>
  )
}

function Odemeler({ v, yenile }: { v: Veri; yenile: () => void }) {
  const { yap, Hata } = useIslem(yenile)
  return <><Baslik alt="PayTR’den gelen sonuçlar. Ödeme gelince faturayı kesip numarasını buraya yazın.">Ödemeler</Baslik>{Hata}{v.odemeler.length ? <OdemeTablosu v={v} liste={v.odemeler} yap={yap} /> : <section className="bos"><h2>Henüz online ödeme yok</h2><p>Faturayla satışlarda paketi müşterinin sayfasından açın.</p></section>}</>
}
function OdemeTablosu({ v, liste, yap }: { v: Veri; liste: Odeme[]; yap: (yol: string, v: object) => Promise<unknown> }) {
  return (
    <div className="tablo"><table><thead><tr><th>Tarih</th><th>Müşteri</th><th>Paket</th><th>Tutar</th><th>Sonuç</th><th>Fatura</th></tr></thead>
      <tbody>{liste.map((o) => <tr key={o.no}>
        <td>{an(o.t)}</td><td><a href={`#musteri-${o.hesap}`}>{o.firma}</a><small>{o.fatura.unvan}, {o.fatura.vergiDairesi} {o.fatura.vergiNo}</small><small>{o.fatura.adres}</small></td>
        <td>{v.paketler[o.paket]}, {o.donem === 'ay' ? '1 ay' : '1 yıl'}{o.indirim > 0 && <small>%{o.indirim} indirimli</small>}</td><td>{tl(o.toplam)}<small>{tl(o.net)} + KDV</small></td>
        <td>{DURUM[o.durum]}{o.test && ' (deneme)'}{o.sonuc && <small>{o.sonuc}</small>}{o.durum === 'incele' && v.rol === 'yonetici' && <Eminmi soru="PayTR’den geri verildi mi?" onay={() => yap(`/odeme/${o.no}`, { islem: 'geri-verildi' })}>Geri verildi olarak kapat</Eminmi>}</td>
        <td>{o.durum === 'odendi' && <FaturaNo o={o} yap={yap} />}</td></tr>)}</tbody></table></div>
  )
}
function FaturaNo({ o, yap }: { o: Odeme; yap: (yol: string, v: object) => Promise<unknown> }) {
  const [no, setNo] = useState(o.faturaNo ?? ''), [ac, setAc] = useState(!o.faturaNo)
  if (!ac) return <>{o.faturaNo} <button className="metin" onClick={() => setAc(true)}>Değiştir</button></>
  return <form className="not" onSubmit={async (e) => { e.preventDefault(); if (await yap(`/odeme/${o.no}`, { islem: 'fatura', faturaNo: no })) setAc(false) }}><input aria-label="Fatura numarası" required maxLength={40} placeholder="Fatura no" value={no} onChange={(e) => setNo(e.target.value)} /><button className="ikincil">Kaydet</button></form>
}

function Ayarlar({ v, yenile }: { v: Veri; yenile: () => void }) {
  const { yap, Hata } = useIslem(yenile), [yeni, setYeni] = useState({ id: '', ad: '', rol: 'ekip' }), [sifre, setSifre] = useState(''), yonetici = v.rol === 'yonetici'
  const { kurulum: k } = v
  async function ekle(g: { id: string; ad: string; rol: string }) { setSifre(''); const c = await yap<{ sifre: string }>('/ekip', { islem: 'ekle', ...g }); if (c) { setSifre(`${g.ad} için kullanıcı adı: ${g.id.toLowerCase()}, şifre: ${c.sifre}`); setYeni({ id: '', ad: '', rol: 'ekip' }) } }
  return (
    <>
      <Baslik>Ayarlar</Baslik>{Hata}
      <section><h2>Kurulum</h2><ul>
        <li className={k.eposta && !k.posta.hata ? 'durum-iyi' : 'durum-kotu'}>{!k.eposta ? 'E-posta sunucusu tanımlı değil. Üyeler portala girebilir, ama hoş geldiniz, şifre yenileme ve ödeme e-postaları gitmez.' : k.posta.hata ? 'E-posta gönderilemiyor.' : k.posta.giden ? `E-posta gönderimi çalışıyor. Son e-posta ${once(k.posta.giden)} gitti.` : 'E-posta bilgileri girildi, henüz e-posta gönderilmedi.'}</li>
        <li className={k.odeme === 'canli' && !k.eksik.length ? 'durum-iyi' : 'durum-kotu'}>{k.odeme === 'yok' ? 'PayTR bilgileri girilmedi. Müşteriler paket alamaz, yalnızca ücretsiz deneme açık.' : k.odeme === 'deneme' ? 'PayTR deneme kipinde. Yalnızca deneme hesabı diye işaretlediğiniz müşteriler ödeme sayfasını görür.' : k.eksik.length ? 'PayTR hazır, ama sözleşme bilgileri eksik olduğu için satış kapalı.' : 'PayTR ile canlı satış açık.'}</li>
        {k.eksik.length > 0 && <li className="durum-kotu">Satış sözleşmesinde eksik: {k.eksik.join(', ')}.</li>}</ul></section>
      {v.ayar && <><PaytrAyari a={v.ayar} yenile={yenile} /><PostaAyari a={v.ayar} acik={k.eposta} durum={k.posta} yenile={yenile} /><OlcumAyari a={v.ayar} yenile={yenile} /></>}
      <section><h2>Paket sınırları</h2><p>Denemede toplam, diğer paketlerde aylık sayıdır. Değişiklik hemen geçerli olur. Ön sitedeki paket yazısı ayrıdır, onu da güncelletin.</p>
        <div className="tablo"><table><thead><tr><th>Paket</th><th>Katalog</th><th>Araştırma</th><th>Kullanıcı</th><th /></tr></thead><tbody>{Object.entries(v.sinirlar).map(([p, s]) => <SinirSatiri key={p} p={p} ad={v.paketler[p]} s={s} acik={yonetici} yap={yap} />)}</tbody></table></div></section>
      <section><h2>Panele girenler</h2>
        <ul className="kaynak ekip genislik">{v.ekip.map((c) => <li key={c.id}><div><b>{c.ad}</b><span>{c.id}, {c.rol === 'yonetici' ? 'yönetici' : 'ekip'}</span></div>{yonetici && c.id !== v.ben && <div className="dugmeler"><Eminmi soru="Eski şifresi geçersiz olsun mu?" onay={() => ekle(c)}>Şifresini yenile</Eminmi><Eminmi soru="Girişi kapatılsın mı?" onay={() => yap('/ekip', { islem: 'sil', id: c.id })}>Çıkar</Eminmi></div>}</li>)}</ul>
        {yonetici && <form className="arama genislik" onSubmit={(e) => { e.preventDefault(); ekle(yeni) }}>
          <label htmlFor="y-ad">Adı<input id="y-ad" required maxLength={60} value={yeni.ad} onChange={(e) => setYeni({ ...yeni, ad: e.target.value })} /></label><label htmlFor="y-id">Kullanıcı adı<input id="y-id" required maxLength={32} autoCapitalize="none" value={yeni.id} onChange={(e) => setYeni({ ...yeni, id: e.target.value })} /></label>
          <label htmlFor="y-rol">Yetki<select id="y-rol" value={yeni.rol} onChange={(e) => setYeni({ ...yeni, rol: e.target.value })}><option value="ekip">Ekip</option><option value="yonetici">Yönetici</option></select></label><button>Ekle</button></form>}
        {sifre && <p className="uyari" role="status">{sifre}. Bu şifre bir daha gösterilmez, şimdi iletin.</p>}
        <p className="kucuk">Ekip müşterileri izler, not girer ve paket açar. Yönetici ayrıca PayTR ve e-posta ayarlarını, sınırları, panele girenleri ve müşteri silmeyi yönetir.</p></section>
    </>
  )
}
function PaytrAyari({ a, yenile }: { a: Ayar; yenile: () => void }) {
  const bos = { no: '', anahtar: '', tuz: '' }, { yap, suruyor, Hata } = useIslem(yenile), [f, setF] = useState(bos), [ac, setAc] = useState(false), [sonuc, setSonuc] = useState(''), { kayitli, canli } = a.paytr
  async function kaydet(e: FormEvent) {
    e.preventDefault(); setSonuc(''); const c = await yap<{ sorun: string }>('/ayar', { islem: 'paytr', ...f }); if (!c) return
    setF(bos); setAc(false); setSonuc(c.sorun ? `Kaydedildi, ama deneme olmadı. ${c.sorun}` : 'Kaydedildi. PayTR bilgileri kabul etti, şimdi deneme ödemesi yapabilirsiniz.')
  }
  const gizli = (ad: 'anahtar' | 'tuz', etiket: string) => <label htmlFor={`p-${ad}`}>{etiket}<input id={`p-${ad}`} type="password" autoComplete="new-password" required maxLength={200} value={f[ad]} onChange={(e) => setF({ ...f, [ad]: e.target.value })} /></label>
  return (
    <section><h2>PayTR</h2>{Hata}{sonuc && <p className="uyari" role="status">{sonuc}</p>}
      {kayitli && !ac ? <>
        <p>Mağaza bilgileri kayıtlı, güvenlik için burada gösterilmez. {canli ? 'Müşteriler kartla satın alabilir.' : 'Deneme kipinde, karttan para çekilmez.'}</p>
        <div className="dugmeler">{canli ? <Eminmi key="d" soru="Müşteriler satın alamayacak. Emin misiniz?" onay={() => yap('/ayar', { islem: 'paytr-kip', canli: false })}>Deneme kipine dön</Eminmi>
          : <Eminmi key="c" soru={a.denendi ? 'Kartlardan gerçek para çekilecek. Emin misiniz?' : 'Henüz başarılı bir deneme ödemesi yok. Yine de açılsın mı?'} onay={() => yap('/ayar', { islem: 'paytr-kip', canli: true })}>Canlı satışı aç</Eminmi>}
          <button className="metin" onClick={() => { setAc(true); setSonuc('') }}>Bilgileri değiştir</button></div>
      </> : <form className="form kutu" autoComplete="off" onSubmit={kaydet}>
        <p>Üç değer de PayTR mağaza panelinde Bilgi sayfasındadır.</p>
        <label htmlFor="p-no">Mağaza no<input id="p-no" required inputMode="numeric" maxLength={20} value={f.no} onChange={(e) => setF({ ...f, no: e.target.value })} /></label>{gizli('anahtar', 'Mağaza parolası (merchant key)')}{gizli('tuz', 'Mağaza gizli anahtarı (merchant salt)')}
        <div className="dugmeler"><button disabled={suruyor}>{suruyor ? 'Deneniyor…' : 'Kaydet ve dene'}</button>{ac && <button type="button" className="metin" onClick={() => setAc(false)}>Vazgeç</button>}</div></form>}
      <label className="bildirim" htmlFor="p-bildirim">PayTR panelinde Ayarlar altındaki Bildirim URL alanına yazılacak adres<input id="p-bildirim" readOnly value={a.bildirim} onFocus={(e) => e.target.select()} /></label>
      <p className="kucuk">Bu mağaza başka bir sitede de kullanılıyorsa bildirim adresini değiştirmeyin, o sitenin ödemeleri bozulur. PayTR’den ikinci mağaza isteyin.</p>
      {!canli && <p className="kucuk">Deneme ödemesi: portalda bir üyelik açın, Müşteriler sayfasında onu “Bizim deneme hesabımız” diye işaretleyin, sonra o üyelikle Paketim sayfasından bir paket satın alın. Ödemeler sayfasında “Ödendi (deneme)” görünce canlı satışı açın.</p>}
    </section>
  )
}
function PostaAyari({ a, acik, durum, yenile }: { a: Ayar; acik: boolean; durum: Veri['kurulum']['posta']; yenile: () => void }) {
  const { yap, suruyor, Hata } = useIslem(yenile), [f, setF] = useState({ sunucu: '', port: 587, kullanici: 'info@ostbilisim.com', gonderen: 'info@ostbilisim.com', yerel: false, ...a.posta, sifre: '' }), [ac, setAc] = useState(!acik), [sonuc, setSonuc] = useState('')
  async function kaydet(e: FormEvent) {
    e.preventDefault(); setSonuc(''); const c = await yap<{ kime: string; sorun: string }>('/ayar', { islem: 'posta', ...f }); if (!c) return
    setF({ ...f, sifre: '' }); setAc(Boolean(c.sorun)); setSonuc(c.sorun ? `Kaydedildi, ama deneme e-postası gönderilemedi: ${c.sorun}` : `${c.kime} adresine deneme e-postası gönderildi. Gelmediyse istenmeyen klasörüne bakın.`)
  }
  return (
    <section><h2>E-posta gönderimi</h2>{Hata}{sonuc && <p className="uyari" role="status">{sonuc}</p>}
      <p>Hoş geldiniz, doğrulama, şifre yenileme, ödeme onayı ve süre hatırlatma e-postaları bu hesaptan gider.</p>
      {durum.hata && <p className="uyari">Son hata, {once(durum.hata.t)}: {durum.hata.neden}</p>}
      {durum.bekleyen > 0 && <div className="dugmeler"><span>{durum.bekleyen} e-posta gönderilmeyi bekliyor. {acik ? 'Kendiliğinden yeniden denenir.' : 'Bilgileri girince kendiliğinden gider.'}</span>{acik && <button className="ikincil" disabled={suruyor} onClick={() => yap('/ayar', { islem: 'posta-gonder' })}>Şimdi dene</button>}</div>}
      {durum.gitmeyen.length > 0 && <ul>{durum.gitmeyen.map((g) => <li key={g.kime + g.neden}><b>{g.kime}</b>: {g.neden}</li>)}</ul>}
      {!ac ? <button className="metin" onClick={() => setAc(true)}>Bilgileri değiştir</button> : <form className="form kutu" autoComplete="off" onSubmit={kaydet}>
        <div className="yanyana"><label htmlFor="e-sunucu">Giden posta sunucusu (SMTP)<input id="e-sunucu" required maxLength={200} placeholder="mail.firma.com" value={f.sunucu} onChange={(e) => setF({ ...f, sunucu: e.target.value })} /></label>
          <label htmlFor="e-port">Port<input id="e-port" type="number" required min={1} max={65535} value={Number.isNaN(f.port) ? '' : f.port} onChange={(e) => setF({ ...f, port: e.target.valueAsNumber })} /></label></div>
        <label htmlFor="e-kullanici">Kullanıcı adı<input id="e-kullanici" maxLength={200} autoComplete="off" value={f.kullanici} onChange={(e) => setF({ ...f, kullanici: e.target.value })} /></label>
        <label htmlFor="e-sifre">Şifre<input id="e-sifre" type="password" autoComplete="new-password" maxLength={200} placeholder={a.posta ? 'Aynı kalacaksa boş bırakın' : ''} value={f.sifre} onChange={(e) => setF({ ...f, sifre: e.target.value })} /></label>
        <label htmlFor="e-gonderen">Gönderen adresi<input id="e-gonderen" type="email" required maxLength={200} value={f.gonderen} onChange={(e) => setF({ ...f, gonderen: e.target.value })} /></label>
        <label className="onay satir-onay" htmlFor="e-yerel"><input id="e-yerel" type="checkbox" checked={f.yerel} onChange={(e) => setF({ ...f, yerel: e.target.checked })} /><span>Sunucu bizim, sertifika hatasını yok say</span></label>
        <div className="dugmeler"><button disabled={suruyor}>{suruyor ? 'Deneniyor…' : 'Kaydet ve dene'}</button>{acik && <button type="button" className="metin" onClick={() => setAc(false)}>Vazgeç</button>}</div></form>}
    </section>
  )
}
function OlcumAyari({ a, yenile }: { a: Ayar; yenile: () => void }) {
  const o = a.olcum, { yap, suruyor, Hata } = useIslem(yenile), [f, setF] = useState({ kayit: o?.kayit ?? '', satis: o?.satis ?? '' }), [ac, setAc] = useState(!o)
  const kod = (ad: 'kayit' | 'satis', etiket: string) => <label htmlFor={`g-${ad}`}>{etiket}<textarea id={`g-${ad}`} required rows={3} maxLength={5000} spellCheck={false} placeholder="AW-123456789/AbCdEfGh" value={f[ad]} onChange={(e) => setF({ ...f, [ad]: e.target.value })} /></label>
  async function kaydet(e: FormEvent) { e.preventDefault(); if (await yap('/ayar', { islem: 'olcum', etiket: f.kayit, ...f })) setAc(false) }
  return (
    <section><h2>Google reklam ölçümü</h2>{Hata}
      <p>Hangi reklamın kayıt ve satış getirdiğini Google Ads’te gösterir. Yalnızca çerez izni veren ziyaretçiler sayılır, deneme hesaplarınız sayılmaz.</p>
      {o && !ac ? <>
        <p><b>{o.acik ? 'Ölçüm açık.' : 'Kodlar kayıtlı, ölçüm kapalı.'}</b> Ücretsiz deneme kaydı: {o.kayit}. Satın alma: {o.satis}.</p>
        <div className="dugmeler">{o.acik ? <button className="metin" onClick={() => yap('/ayar', { islem: 'olcum-ac', acik: false })}>Ölçümü kapat</button>
          : !a.olcumMetni ? <span>Çerez ve KVKK metni hukukçu onayını bekliyor. Onaylanan metin yeni sürümle gelince ölçümü buradan açarsınız.</span>
          : <Eminmi soru="Google Ads kodları doğru mu? Ölçüm hemen başlar." onay={() => yap('/ayar', { islem: 'olcum-ac', acik: true })}>Ölçümü aç</Eminmi>}
          <button className="metin" onClick={() => { setF({ kayit: o.kayit, satis: o.satis }); setAc(true) }}>Kodları değiştir</button></div>
      </> : <form className="form kutu" onSubmit={kaydet}>
        <p>Google Ads’te iki dönüşüm açın: biri “Ücretsiz deneme kaydı”, biri “Satın alma”. Her birinin verdiği etkinlik snippet’ini olduğu gibi yapıştırın.</p>
        {kod('kayit', 'Ücretsiz deneme kaydı kodu')}{kod('satis', 'Satın alma kodu')}
        <div className="dugmeler"><button disabled={suruyor}>Kaydet</button>{o && <button type="button" className="metin" onClick={() => setAc(false)}>Vazgeç</button>}</div></form>}
      <p className="kucuk">Google Ads sayfa adresi isterse: kayıt için {a.tesekkur.kayit}, satış için {a.tesekkur.satis}</p>
    </section>
  )
}
function SinirSatiri({ p, ad, s, acik, yap }: { p: string; ad: string; s: Sinir; acik: boolean; yap: (yol: string, v: object) => Promise<unknown> }) {
  const [d, setD] = useState(s), alan = (k: keyof Sinir, etiket: string) => <td><input type="number" min={k === 'kisi' ? 1 : 0} disabled={!acik} aria-label={`${ad} ${etiket}`} value={Number.isNaN(d[k]) ? '' : d[k]} onChange={(e) => setD({ ...d, [k]: e.target.valueAsNumber })} /></td>
  return <tr><th>{ad}</th>{alan('katalog', 'katalog')}{alan('arastirma', 'araştırma')}{alan('kisi', 'kullanıcı')}<td>{acik && JSON.stringify(d) !== JSON.stringify(s) && <button onClick={() => yap('/sinir', { paket: p, ...d })}>Kaydet</button>}</td></tr>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Panel /></StrictMode>)
