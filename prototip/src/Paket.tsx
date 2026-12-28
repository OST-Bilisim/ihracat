import { useEffect, useState, type FormEvent } from 'react'
import { Baslik } from './ortak'
import { cagir, olayBildir } from './sunucu'

type PaketId = 'basic' | 'plus' | 'premium'
type Donem = 'ay' | 'yil'
interface Tutar { net: number; kdv: number; toplam: number }
interface Hesap {
  uye: { id: string; ad: string; eposta: string; telefon: string } | null; firma: string; yetki: 'sahip' | 'duzenler' | 'gorur'
  hak: { paket: PaketId | 'deneme'; ad: string; sinirsiz: boolean; bitis: number | null; suresiDoldu: boolean; sinir: { katalog: number; arastirma: number; kisi: number }; kullanilan: { katalog: number; arastirma: number }; yenilenme: number | null }
  paketler: { id: PaketId; ad: string; soz: string; ay: number; satista: boolean; maddeler: string[]; sinir: { katalog: number; arastirma: number; kisi: number }; alinabilir: boolean; tutar: { ay: Tutar; yil: Tutar } | null }[]
  indirim: { yuzde: number; bitis: number } | null; odemeAcik: boolean; fatura: { unvan: string; vergiDairesi: string; vergiNo: string; adres: string } | null
  ekip: { id: string; ad: string; eposta: string; yetki: 'sahip' | 'duzenler' | 'gorur' }[]; davetler: { id: string; eposta: string; yetki: string }[]
  odemeler: { no: string; t: number; paket: PaketId; donem: Donem; toplam: number; durum: string; faturaNo: string }[]
}
const tl = (kurus: number) => `${(kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: kurus % 100 ? 2 : 0 })} TL`
const tarih = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
const YETKI = { sahip: 'Hesap sahibi', duzenler: 'Düzenler', gorur: 'Yalnızca görür' }
const gonder = <T,>(yol: string, v: object) => cagir<T>(yol, { method: 'POST', body: JSON.stringify(v) })

export function Paket() {
  const [h, setH] = useState<Hesap | null>(null)
  const [hata, setHata] = useState('')
  const [donem, setDonem] = useState<Donem>('ay')
  const [secim, setSecim] = useState<{ id: PaketId; tur: 'satin-al' | 'talep' } | null>(null)
  const yukle = () => cagir<Hesap>('/api/hesap').then(setH, (e: Error) => setHata(e.message))
  useEffect(() => { yukle(); olayBildir('paket-inceledi') }, [])
  useEffect(() => { if (secim) document.getElementById('satin-al')?.scrollIntoView({ behavior: 'smooth' }) }, [secim])
  if (!h) return <><Baslik>Paketim</Baslik>{hata ? <p className="uyari" role="alert">{hata}</p> : <p>Yükleniyor…</p>}</>
  const { hak } = h, sahip = h.yetki === 'sahip', secilen = h.paketler.find((p) => p.id === secim?.id)

  return (
    <>
      <Baslik alt={hak.sinirsiz ? 'Bu hesapta sınır yok.' : hak.suresiDoldu ? 'Paketinizin süresi doldu. Kayıtlarınız duruyor.' : hak.bitis ? `${hak.ad} paketiniz ${tarih(hak.bitis)} tarihine kadar geçerli. Kendiliğinden yenilenmez.` : 'Ücretsiz denemedesiniz. Kart bilgisi istemiyoruz.'}>Paketim</Baslik>
      {!hak.sinirsiz && <dl className="sayilar">
        <div><dt>Katalog okuma{hak.paket !== 'deneme' && ', bu ay'}</dt><dd>{hak.kullanilan.katalog}<small> / {hak.sinir.katalog}</small></dd></div>
        <div><dt>Firma araştırması{hak.paket !== 'deneme' && ', bu ay'}</dt><dd>{hak.kullanilan.arastirma}<small> / {hak.sinir.arastirma}</small></dd></div>
        <div><dt>Kullanıcı</dt><dd>{h.ekip.length}<small> / {hak.sinir.kisi}</small></dd></div>
      </dl>}
      <p className="ipucu">Hata veren ya da sonuç bulamayan işlem hakkınızdan düşmez.{hak.yenilenme && ` Aylık haklar ${tarih(hak.yenilenme)} tarihinde yenilenir.`}</p>

      <section>
        <h2>Paketler</h2>
        <div className="secenekler" role="group" aria-label="Ödeme dönemi">
          {([['ay', 'Aylık'], ['yil', 'Yıllık, 2 ay bedava']] as const).map(([k, ad]) => <label key={k} htmlFor={`donem-${k}`}><input type="radio" name="donem" id={`donem-${k}`} checked={donem === k} onChange={() => setDonem(k)} />{ad}</label>)}
        </div>
        {h.indirim && <p className="oneri">Size özel: {tarih(h.indirim.bitis)} tarihine kadar aylık alımda %{h.indirim.yuzde} indirim.</p>}
        <ul className="paketler">
          {h.paketler.map((p) => {
            const online = p.satista && h.odemeAcik, simdiki = hak.paket === p.id && !hak.sinirsiz
            return (
              <li key={p.id} className={simdiki ? 'simdiki' : ''}>
                <h3>{p.ad}</h3><p className="yer">{simdiki ? 'Şu anki paketiniz' : p.soz}</p>
                <p className="fiyat">{p.tutar ? <><b>{tl(p.tutar[donem].net)}</b> + KDV / {donem === 'ay' ? 'ay' : 'yıl'}</> : <><b>{p.ay.toLocaleString('tr-TR')} TL</b>’den + KDV / ay</>}</p>
                <ul><li>Ayda {p.sinir.katalog} katalog okuma</li><li>Ayda {p.sinir.arastirma} firma araştırması</li><li>{p.sinir.kisi === 1 ? 'Tek kullanıcı' : `${p.sinir.kisi} kullanıcı`}</li>{p.maddeler.map((m) => <li key={m}>{m}</li>)}</ul>
                {sahip && h.uye && (p.alinabilir ? <button className={simdiki ? 'ikincil' : ''} onClick={() => setSecim({ id: p.id, tur: online ? 'satin-al' : 'talep' })}>{!p.tutar ? 'Teklif alın' : !online ? 'Bizi arayın deyin' : simdiki ? 'Süreyi uzat' : 'Satın al'}</button> : <p className="kucuk">Süren paketiniz bundan geniş.</p>)}
              </li>
            )
          })}
        </ul>
        {!sahip && <p className="ipucu">Paketi yalnızca hesabın sahibi değiştirebilir.</p>}
      </section>

      {secilen && h.uye && <div id="satin-al" key={secim!.id + secim!.tur}>{secim!.tur === 'talep' ? <Talep h={h} p={secilen} /> : <SatinAl h={h} p={secilen} donem={donem} />}</div>}
      {sahip && h.uye && <Ekip h={h} yenile={yukle} />}
      {h.odemeler.length > 0 && <section><h2>Ödemelerim</h2><div className="kaydir genislik"><table><thead><tr><th>Tarih</th><th>Paket</th><th>Tutar</th><th>Fatura</th></tr></thead>
        <tbody>{h.odemeler.map((o) => <tr key={o.no}><td>{tarih(o.t)}</td><td>{h.paketler.find((p) => p.id === o.paket)?.ad}, {o.donem === 'ay' ? '1 ay' : '1 yıl'}</td><td>{tl(o.toplam)}</td><td>{o.durum === 'incele' ? 'İnceleniyor' : o.durum === 'iade' ? 'Geri verildi' : o.faturaNo || 'Hazırlanıyor'}</td></tr>)}</tbody></table></div></section>}
    </>
  )
}

function Talep({ h, p }: { h: Hesap; p: Hesap['paketler'][number] }) {
  const [telefon, setTelefon] = useState(h.uye!.telefon), [mesaj, setMesaj] = useState(''), [durum, setDurum] = useState<'' | 'gidiyor' | 'tamam'>(''), [hata, setHata] = useState('')
  async function yolla(e: FormEvent) {
    e.preventDefault(); setDurum('gidiyor'); setHata('')
    try { await gonder('/api/talep', { paket: p.id, telefon, mesaj }); setDurum('tamam') } catch (x) { setHata((x as Error).message); setDurum('') }
  }
  if (durum === 'tamam') return <section className="bos" role="status"><h2>İsteğinizi aldık</h2><p>Ekibimiz {telefon} numarasından sizi arayacak.</p></section>
  return (
    <form className="form kutu" onSubmit={yolla}>
      <h2>{p.ad} için sizi arayalım</h2>
      <label htmlFor="t-telefon">Telefon<input id="t-telefon" type="tel" required maxLength={20} value={telefon} onChange={(e) => setTelefon(e.target.value)} /></label>
      <label htmlFor="t-mesaj">Neye ihtiyacınız var?<textarea id="t-mesaj" rows={3} maxLength={1000} value={mesaj} onChange={(e) => setMesaj(e.target.value)} placeholder="Ürününüz, hedef ülkeniz" /></label>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button disabled={durum === 'gidiyor'}>Gönder</button>
    </form>
  )
}

function SatinAl({ h, p, donem }: { h: Hesap; p: Hesap['paketler'][number]; donem: Donem }) {
  const [f, setF] = useState({ unvan: h.fatura?.unvan ?? h.firma, vergiDairesi: h.fatura?.vergiDairesi ?? '', vergiNo: h.fatura?.vergiNo ?? '', adres: h.fatura?.adres ?? '', telefon: h.uye!.telefon, ticari: false, satis: false })
  const [bekliyor, setBekliyor] = useState(false), [hata, setHata] = useState('')
  const t = p.tutar![donem], yaz = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  async function ode(e: FormEvent) {
    e.preventDefault(); setBekliyor(true); setHata('')
    try { location.href = (await gonder<{ adres: string }>('/api/satin-al', { ...f, paket: p.id, donem })).adres } catch (x) { setHata((x as Error).message); setBekliyor(false) }
  }
  const metin = (ad: string, etiket: string, ek = {}) => <label htmlFor={`f-${ad}`}>{etiket}<input id={`f-${ad}`} required value={f[ad as 'unvan']} onChange={yaz(ad)} {...ek} /></label>
  return (
    <form className="form kutu" onSubmit={ode}>
      <h2>{p.ad}, {donem === 'ay' ? '1 ay' : '1 yıl'}</h2>
      <dl className="ozet"><div><dt>Kapsam</dt><dd>Ayda {p.sinir.katalog} katalog, {p.sinir.arastirma} araştırma, {p.sinir.kisi} kullanıcı</dd></div><div><dt>Tutar</dt><dd>{tl(t.net)}</dd></div><div><dt>KDV</dt><dd>{tl(t.kdv)}</dd></div><div className="toplam"><dt>Ödenecek</dt><dd>{tl(t.toplam)}</dd></div></dl>
      <p className="kucuk">Tek çekimdir, kendiliğinden yenilenmez.{h.hak.bitis && !h.hak.suresiDoldu && h.hak.paket !== 'deneme' ? h.hak.paket === p.id ? ' Süre, bugünkü paketinizin bitişine eklenir.' : ` Kalan ${h.hak.ad} süreniz fiyat oranında gün olarak eklenir.` : ''}</p>
      {metin('unvan', 'Fatura unvanı', { maxLength: 200, autoComplete: 'organization' })}
      <div className="yanyana">{metin('vergiDairesi', 'Vergi dairesi', { maxLength: 80 })}{metin('vergiNo', 'Vergi numarası (şahıs işletmesinde TC kimlik no)', { inputMode: 'numeric', pattern: '\\d{10,11}', maxLength: 11, title: '10 veya 11 rakam' })}</div>
      {metin('adres', 'Fatura adresi', { maxLength: 400, autoComplete: 'street-address' })}
      {metin('telefon', 'Telefon', { type: 'tel', maxLength: 20 })}
      <label className="onay satir-onay" htmlFor="f-ticari"><input id="f-ticari" type="checkbox" required checked={f.ticari} onChange={(e) => setF({ ...f, ticari: e.target.checked })} /><span>Hizmeti ticari veya mesleki faaliyetim için satın alıyorum.</span></label>
      <label className="onay satir-onay" htmlFor="f-satis"><input id="f-satis" type="checkbox" required checked={f.satis} onChange={(e) => setF({ ...f, satis: e.target.checked })} /><span><a href="/sozlesme/satis" target="_blank" rel="noreferrer">Satış sözleşmesini</a> okudum, iade olmadığını biliyorum.</span></label>
      {hata && <p className="uyari" role="alert">{hata}</p>}
      <button disabled={bekliyor}>{bekliyor ? 'Açılıyor…' : `${tl(t.toplam)} öde`}</button>
      <p className="kucuk">Kart bilgilerinizi bir sonraki adımda PayTR’nin güvenli formuna yazarsınız.</p>
    </form>
  )
}

function Ekip({ h, yenile }: { h: Hesap; yenile: () => void }) {
  const [eposta, setEposta] = useState(''), [yetki, setYetki] = useState('duzenler'), [sonuc, setSonuc] = useState<{ baglanti: string; gitti: boolean } | null>(null), [hata, setHata] = useState(''), [emin, setEmin] = useState('')
  const yap = async (v: object) => { setHata(''); try { const y = await gonder<{ baglanti: string; gitti: boolean }>('/api/ekip', v); yenile(); return y } catch (e) { setHata((e as Error).message); return null } }
  if (h.hak.sinir.kisi < 2 && h.ekip.length < 2) return <section><h2>Ekip üyeleri</h2><p>Ekip arkadaşlarınızla aynı kayıtlarda çalışmak ve kimin değişiklik yapabileceğini belirlemek Plus paketinde açılır.</p></section>
  return (
    <section>
      <h2>Ekip üyeleri</h2>
      <p>Eklediğiniz kişiler ürünlerinizi, firmalarınızı ve takip notlarınızı görür. Paketi ve ödemeleri yalnızca siz yönetirsiniz.</p>
      {h.hak.sinir.kisi < 2 && <p className="uyari">Paketiniz tek kullanıcıyı kapsadığı için diğer üyeler şu an yalnızca görüntüleyebilir.</p>}
      <ul className="kaynak ekip">
        {h.ekip.map((u) => <li key={u.id}><div><b>{u.ad}</b><span>{u.eposta}</span></div>{u.yetki === 'sahip' ? <span>{YETKI.sahip}</span> : <div className="dugmeler">
          <select aria-label={`${u.ad} yetkisi`} value={u.yetki} onChange={(e) => yap({ islem: 'yetki', id: u.id, yetki: e.target.value })}><option value="duzenler">{YETKI.duzenler}</option><option value="gorur">{YETKI.gorur}</option></select>
          {emin === u.id ? <><button className="ikincil" onClick={() => yap({ islem: 'cikar', id: u.id })}>Çıkar</button><button className="metin" onClick={() => setEmin('')}>Vazgeç</button></> : <button className="metin" onClick={() => setEmin(u.id)}>Çıkar</button>}</div>}</li>)}
        {h.davetler.map((d) => <li key={d.id}><div><b>{d.eposta}</b><span>Davet edildi, henüz katılmadı</span></div><button className="metin" onClick={() => yap({ islem: 'davet-iptal', id: d.id })}>Daveti geri al</button></li>)}
      </ul>
      {h.hak.sinir.kisi > 1 && <form className="arama" onSubmit={async (e) => { e.preventDefault(); const y = await yap({ islem: 'davet', eposta, yetki }); if (y) { setSonuc(y); setEposta('') } }}>
        <label htmlFor="d-eposta">E-posta<input id="d-eposta" type="email" required value={eposta} onChange={(e) => setEposta(e.target.value)} /></label>
        <label htmlFor="d-yetki">Yetki<select id="d-yetki" value={yetki} onChange={(e) => setYetki(e.target.value)}><option value="duzenler">{YETKI.duzenler}</option><option value="gorur">{YETKI.gorur}</option></select></label>
        <button>Davet et</button>
      </form>}
      {hata && <p className="uyari" role="alert">{hata}</p>}
      {sonuc && <div role="status"><p>{sonuc.gitti ? 'Davet e-postası gönderildi. İsterseniz bağlantıyı siz de iletebilirsiniz:' : 'Bu bağlantıyı ekip arkadaşınıza iletin, 7 gün geçerlidir:'}</p><input readOnly aria-label="Davet bağlantısı" value={sonuc.baglanti} onFocus={(e) => e.target.select()} /></div>}
    </section>
  )
}
