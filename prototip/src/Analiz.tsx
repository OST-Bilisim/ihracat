import { useEffect, useState, type ReactNode } from 'react'
import { Baslik, Bilgi, Bilinmiyor, Bos } from './ortak'
import { UrunSecici } from './Pazar'
import { birim, KAYNAK, para, PUAN_ALTSINIR, satirlar, segmentler, tedarikciler, ulkeAdi, yorumlar, yuzde, type PazarKaydi, type Satir } from './analiz'
import { firmalar, guncelle, KULLANICI, PLUS_VAR, tarihYaz, urunBul, useDurum, type KayitliUrun } from './durum'
import { firmaUyumu } from './Kesif'
import { pazarGetir, segmentGetir, type PazarYaniti, type RehberYaniti } from './sunucu'
import { turleri, ULKELER, type Firma } from './veri'

const onbellek = new Map<string, PazarYaniti>()
const KODSUZ: PazarYaniti = { veri: null, yakin: [] }
/** Ürünün HS koduna göre ticaret kaydı. Kod istatistikte yoksa kullanıcının seçtiği yakın kod kullanılır. */
export function usePazar(urun: KayitliUrun | undefined) {
  const { hsSecim } = useDurum()
  const hs = urun && PLUS_VAR && KULLANICI ? hsSecim[urun.id] ?? urunBul(urun.id).hs : ''
  const [, yenile] = useState(0)
  const [hata, setHata] = useState<{ hs: string; metin: string } | null>(null)
  const [deneme, setDeneme] = useState(0)
  useEffect(() => {
    if (!hs || onbellek.has(hs)) return
    let iptal = false
    pazarGetir(hs).then((y) => { onbellek.set(hs, y); if (!iptal) yenile((n) => n + 1) }, (e: Error) => { if (!iptal) setHata({ hs, metin: e.message }) })
    return () => { iptal = true }
  }, [hs, deneme])
  return { hs, yanit: hs ? onbellek.get(hs) : KODSUZ, hata: hata?.hs === hs && !onbellek.has(hs) ? hata.metin : '', yeniden: () => { setHata(null); setDeneme(deneme + 1) } }
}

const rehber = new Map<string, RehberYaniti>()
/** Açık firma rehberinde, ürünü alması beklenen faaliyet gruplarının kayıt sayısı. Rehberi olmayan ülkede null döner. */
export function useRehber(urun: KayitliUrun, ulke: string) {
  const hs = urunBul(urun.id).hs, anahtar = [ulke, urun.ad, hs, urun.kullanim].join('|'), var_ = ULKELER.some((u) => u.kod === ulke)
  const [hata, setHata] = useState({ anahtar: '', metin: '' })
  const [, yenile] = useState(0)
  useEffect(() => {
    if (!var_ || rehber.has(anahtar)) return
    let iptal = false
    segmentGetir(ulke, { ad: urun.ad, hs, kullanim: urun.kullanim }).then((y) => { rehber.set(anahtar, y); if (!iptal) yenile((n) => n + 1) }, (e: Error) => { if (!iptal) setHata({ anahtar, metin: e.message }) })
    return () => { iptal = true }
  }, [anahtar])
  return { var_, yanit: rehber.get(anahtar), hata: hata.anahtar === anahtar ? hata.metin : '' }
}

function Rehber({ urun, ulke }: { urun: KayitliUrun; ulke: string }) {
  const { var_, yanit, hata } = useRehber(urun, ulke)
  if (!var_) return null
  return (
    <section className="genis">
      <h2>Alıcı olabilecek sektörler</h2>
      {hata ? <p className="uyari" role="alert">{hata}</p> : !yanit ? <p className="ipucu" role="status">Firma rehberi sayılıyor</p>
        : !yanit.tur ? <p>Ürün türü tanınmadığı için sektör önerilemedi. Ürün adını daha genel yazmayı deneyin.</p> : <>
          <p>Bu ürünü alması beklenen faaliyet alanları ve {ulkeAdi(ulke)} için açık firma rehberindeki kayıt sayısı.</p>
          <div className="kaydir"><table className="sayisal">
            <thead><tr><th>Faaliyet alanı</th><th>Ürünle ilgisi</th><th>Rehberdeki kayıt</th><th>En çok kayıt olan şehirler</th></tr></thead>
            <tbody>{yanit.segmentler.map((s) => <tr key={s.ad}><th scope="row">{s.ad[0].toLocaleUpperCase('tr') + s.ad.slice(1)}</th><td>{s.ilgi}</td><td>{s.kayit.toLocaleString('tr-TR')}</td><td>{s.sehirler.length ? s.sehirler.map(([x, n]) => `${x} (${n.toLocaleString('tr-TR')})`).join(', ') : <Bilinmiyor />}</td></tr>)}</tbody>
          </table></div>
          <p className="kucuk">Kaynak: <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps</a>, {tarihYaz(yanit.tarih)}. Yalnızca web sitesi olan sanayi kayıtları sayılır; rehberin kapsamı ülkeden ülkeye değişir, bu yüzden sayılar pazarın büyüklüğünü göstermez. İlgi düzeyi ürün türüne göre sabit kurallarla belirlenir.</p>
        </>}
    </section>
  )
}

/** Plus sayfalarının ortak kapısı: paket, ürün, HS kodu ve veri hazırsa içeriği gösterir. */
export function PlusSayfa({ baslik, alt, children }: { baslik: string; alt: (urun: string) => string; children: (urun: KayitliUrun, r: PazarKaydi) => ReactNode }) {
  const { urunler, secili } = useDurum()
  const urun = urunler.find((u) => u.id === secili) ?? urunler[0]
  const { hs, yanit, hata, yeniden } = usePazar(urun)
  if (!KULLANICI) return <Bos baslik="Bu sayfa portalda çalışır" metin="Gerçek ticaret istatistikleri için portala giriş yapın." git="panel" dugme="Ana panele dön" />
  if (!PLUS_VAR) return <Bos baslik={`${baslik} Plus paketinde`} metin="Ülke karşılaştırması, rakip ve alıcı segmenti analizi, Excel ve PDF raporları Plus ve Premium paketlerinde açıktır." git="paket" dugme="Paketleri gör" />
  if (!urun) return <Bos baslik="Önce bir ürün ekleyin" metin="Analiz, ürününüzün HS koduna göre hazırlanır." git="urun-ekle" dugme="Ürün ekle" />
  return (
    <>
      <Baslik alt={alt(urun.ad)} yan={<UrunSecici />}>{baslik}</Baslik>
      {hata ? <div className="uyari" role="alert">{hata} <button className="metin" onClick={yeniden}>Yeniden dene</button></div>
        : !yanit ? <p className="ipucu" role="status">Ticaret kaydı açılıyor</p>
        : yanit.veri ? <>
          <HsBilgi urun={urun} kod={yanit.veri.hs} revizyon={yanit.veri.revizyon} />
          {children(urun, yanit.veri)}
          <KaynakNotu r={yanit.veri} />
        </> : <KodSec urun={urun} hs={hs} yakin={yanit.yakin} />}
    </>
  )
}
const hsYaz = (k: string) => `${k.slice(0, 4)}.${k.slice(4)}`

function HsBilgi({ urun, kod, revizyon }: { urun: KayitliUrun; kod: string; revizyon: string }) {
  const { hsSecim } = useDurum()
  const secilen = hsSecim[urun.id]
  return <p className="ipucu ekranda">HS {hsYaz(kod)} koduna göre ({revizyon} sınıflaması). {secilen
    ? <>Bu kodu analiz için siz seçtiniz. <button className="metin" onClick={() => guncelle((d) => { const { [urun.id]: _, ...kalan } = d.hsSecim; return { hsSecim: kalan } })}>Ürünün koduna dön</button></>
    : !urun.hsOnay && <>Kodu henüz onaylamadınız; kod yanlışsa bu sayılar da başka bir ürüne aittir. <a href="#urun-duzenle" onClick={() => guncelle({ secili: urun.id })}>Kodu kontrol edin</a></>}{!urun.tanim && ' Ticaret sayıları gerçektir; yalnızca örnek ürünün firmaları kurgudur.'}</p>
}

function KodSec({ urun, hs, yakin }: { urun: KayitliUrun; hs: string; yakin: { hs: string; dunya: number }[] }) {
  if (!yakin.length) return <section className="bos"><h2>HS kodu gerekli</h2><p>{hs ? `“${hs}” koduyla ticaret kaydı bulunamadı.` : 'Bu üründe HS kodu yok.'} Ürün bilgilerinde 6 haneli kodu yazın.</p><a className="dugme" href="#urun-duzenle" onClick={() => guncelle({ secili: urun.id })}>Ürün bilgilerini aç</a></section>
  return (
    <section>
      <h2>Hangi alt kod?</h2>
      <p>“{hs}” için 6 haneli ticaret kaydı yok. Ürününüze uyan alt kodu seçin; emin değilseniz gümrük müşavirinize sorun.</p>
      <ul className="kod-sec">{yakin.map((y) => <li key={y.hs}><b>{hsYaz(y.hs)}</b><span>Dünya ticareti {para(y.dunya)}</span>
        <button className="ikincil" onClick={() => guncelle((d) => ({ hsSecim: { ...d.hsSecim, [urun.id]: y.hs } }))}>Bu kodu kullan</button></li>)}</ul>
    </section>
  )
}

export const KaynakNotu = ({ r }: { r: PazarKaydi }) => (
  <p className="kucuk">Kaynak: <a href={KAYNAK.url} target="_blank" rel="noreferrer">{KAYNAK.ad}</a>, sürüm {r.surum}, {r.yillar[0]}–{r.yillar.at(-1)} ({KAYNAK.lisans}). Hesaplar İhracat Ofisim’e aittir. Son yılın sayıları ülkelerin geç bildirimleriyle sonradan değişebilir.</p>
)

/** Yıllık sütunlar. Değerler sütunların üstünde yazdığı için ayrı eksen yoktur. */
export function Sutunlar({ ad, yillar, seri }: { ad: string; yillar: number[]; seri: (number | null)[] }) {
  const enBuyuk = Math.max(1, ...seri.map((v) => v ?? 0))
  return (
    <figure className="sutunlar">
      <figcaption>{ad}</figcaption>
      <ol>{seri.map((v, i) => <li key={yillar[i]}><span>{v === null ? 'Kayıt yok' : para(v)}</span><i style={{ height: `${(110 * (v ?? 0)) / enBuyuk}px` }} /><b>{yillar[i]}</b></li>)}</ol>
    </figure>
  )
}

export function PazarAnalizi() {
  const [ara, setAra] = useState('')
  const [sira, setSira] = useState<'puan' | 'ithalat' | 'buyume' | 'pay'>('puan')
  const [hepsi, setHepsi] = useState(false)
  const { analizUlke, ulkeler } = useDurum()
  return (
    <PlusSayfa baslik="Pazar analizi" alt={(u) => `${u} için dünya ithalatı, büyüme ve Türkiye’nin payı`}>
      {(_, r) => {
        const tum = satirlar(r), kod = analizUlke && r.u[analizUlke] ? analizUlke : ulkeler.find((k) => r.u[k]) ?? tum[0]?.kod
        const secili = tum.find((s) => s.kod === kod)
        const aranan = ara.trim().toLocaleLowerCase('tr')
        const liste = [...tum].filter((s) => ulkeAdi(s.kod).toLocaleLowerCase('tr').includes(aranan)).sort((a, b) => (sira === 'puan' ? 0 : (b[sira] ?? -Infinity) - (a[sira] ?? -Infinity)))
        const gorunen = hepsi || aranan ? liste : liste.slice(0, 15)
        return (
          <>
            {secili && <UlkeDetay r={r} s={secili} />}
            <section className="genis">
              <h2>Ülke karşılaştırması</h2>
              <div className="arama">
                <label className="secici" htmlFor="ulke-ara">Ülke ara<input id="ulke-ara" value={ara} onChange={(e) => setAra(e.target.value)} /></label>
                <label className="secici" htmlFor="analiz-sira">Sırala<select id="analiz-sira" value={sira} onChange={(e) => setSira(e.target.value as typeof sira)}><option value="puan">Pazar puanı</option><option value="ithalat">İthalat</option><option value="buyume">Büyüme</option><option value="pay">Türkiye’nin payı</option></select></label>
              </div>
              <UlkeTablosu r={r} satir={gorunen} secili={kod} sec={(k) => { guncelle({ analizUlke: k }); scrollTo({ top: 0, behavior: 'smooth' }) }} />
              {!gorunen.length && <p className="ipucu">Bu adla kayıtlı ülke yok.</p>}
              {!hepsi && !aranan && liste.length > 15 && <button className="ikincil" onClick={() => setHepsi(true)}>{liste.length} ülkenin tümünü göster</button>}
            </section>
            <details className="aciklama">
              <summary>Pazar puanı nasıl hesaplanıyor?</summary>
              <p>İthalat hacmi %40, yıllık büyüme %35, Türkiye’nin payı %25 ağırlık taşır. Her ölçüt, ülkenin listedeki sırasına göre 0 ile 100 arasında puanlanır. İthalatı {para(PUAN_ALTSINIR)} altında olan ya da ilk yıl kaydı bulunmayan ülke puan almaz.</p>
              <p>Türkiye’nin payının yüksek olması talebin kanıtı olabileceği gibi Türk firmaları arasında yoğun rekabet anlamına da gelebilir. Puan, satış garantisi değildir.</p>
            </details>
          </>
        )
      }}
    </PlusSayfa>
  )
}

export function UlkeTablosu({ r, satir, secili, sec }: { r: PazarKaydi; satir: Satir[]; secili?: string; sec?: (kod: string) => void }) {
  const son = r.yillar.at(-1)
  return (
    <div className="kaydir"><table className="sayisal">
      <thead><tr><th>Ülke</th><th>Puan</th><th>İthalat {son}</th><th>Yıllık büyüme</th><th>Türkiye’nin payı</th><th>Ortalama fiyat</th></tr></thead>
      <tbody>{satir.map((s) => (
        <tr key={s.kod} className={s.kod === secili ? 'secili' : ''}>
          <th scope="row">{sec ? <button className="metin" aria-pressed={s.kod === secili} onClick={() => sec(s.kod)}>{ulkeAdi(s.kod)}</button> : ulkeAdi(s.kod)}</th>
          <td>{s.puan ?? <Bilinmiyor>Yok</Bilinmiyor>}</td><td>{para(s.ithalat)}</td><td>{s.buyume === null ? <Bilinmiyor>Kayıt yok</Bilinmiyor> : yuzde(s.buyume)}</td><td>{yuzde(s.pay)}</td><td>{s.fiyat === null ? <Bilinmiyor /> : birim(s.fiyat)}</td>
        </tr>))}</tbody>
    </table></div>
  )
}

export function UlkeDetay({ r, s, rapor }: { r: PazarKaydi; s: Satir; rapor?: boolean }) {
  const son = r.yillar.at(-1), arastirilir = ULKELER.some((u) => u.kod === s.kod)
  return (
    <section className="detay">
      <h2>{ulkeAdi(s.kod)}</h2>
      <dl className="kunye yatay">
        <Bilgi ad="Pazar puanı">{s.puan ?? <Bilinmiyor>Veri yetersiz</Bilinmiyor>}</Bilgi>
        <Bilgi ad={`İthalat ${son}`}>{para(s.ithalat)}</Bilgi>
        <Bilgi ad="Yıllık büyüme">{s.buyume === null ? <Bilinmiyor>Kayıt yok</Bilinmiyor> : yuzde(s.buyume)}</Bilgi>
        <Bilgi ad="Türkiye’nin payı">{yuzde(s.pay)}</Bilgi>
      </dl>
      <div className="grafikler">
        <Sutunlar ad="Toplam ithalat" yillar={r.yillar} seri={r.u[s.kod][0]} />
        <Sutunlar ad="Türkiye’den ithalat" yillar={r.yillar} seri={r.u[s.kod][1]} />
      </div>
      <ul className="yorum">{yorumlar(r, s).map((y) => <li key={y}>{y}</li>)}</ul>
      {!rapor && <div className="dugmeler">
        <a className="dugme" href="#rakip" onClick={() => guncelle({ analizUlke: s.kod })}>Rakipleri incele</a>
        {arastirilir && <a className="dugme ikincil" href="#kesif" onClick={() => guncelle({ ulkeler: [s.kod] })}>Bu ülkede firma bul</a>}
      </div>}
    </section>
  )
}

export function UlkeSecici({ r, kod }: { r: PazarKaydi; kod: string }) {
  const liste = Object.keys(r.u).sort((a, b) => ulkeAdi(a).localeCompare(ulkeAdi(b), 'tr'))
  return <label className="secici" htmlFor="analiz-ulke">Ülke<select id="analiz-ulke" value={kod} onChange={(e) => guncelle({ analizUlke: e.target.value })}>{liste.map((k) => <option key={k} value={k}>{ulkeAdi(k)}</option>)}</select></label>
}

/** Seçili ürün ve ülke için araştırmada bulunan firmalar. */
export function useFirmalar(urun: string, ulke: string) {
  const { takip, elenen } = useDurum()
  return firmalar().filter((f) => f.ulke === ulke && f.urun[urun] && !elenen.some((e) => e.firma === f.id && e.urun === urun))
    .map((f) => ({ f, bant: firmaUyumu(f, urun).bant, takip: takip.find((t) => t.firma === f.id && t.urun === urun) }))
}
export const firmaOzeti = ({ f, bant, takip }: ReturnType<typeof useFirmalar>[number]) => ({
  turler: turleri(f).filter((t) => t !== 'Rakip üretici'), sehir: f.sehir, uygun: bant === 'yuksek' || bant === 'orta', takipte: Boolean(takip),
  iletisim: Boolean(f.eposta || f.telefon || f.iletisimSayfasi) || (!f.site && f.iletisim === 'Doğrulanmış kurumsal kanal'),
})

export function RakipAnalizi() {
  const { analizUlke, ulkeler } = useDurum()
  return (
    <PlusSayfa baslik="Rakip ve alıcı analizi" alt={(u) => `${u} pazarında kim satıyor, kim alabilir?`}>
      {(urun, r) => {
        const kod = analizUlke && r.u[analizUlke] ? analizUlke : ulkeler.find((k) => r.u[k]) ?? satirlar(r)[0]?.kod
        return kod ? <><div className="arama"><UlkeSecici r={r} kod={kod} /></div><Rakipler r={r} kod={kod} /><Alicilar urun={urun} ulke={kod} /></> : <p className="ipucu">Bu kod için ülke kaydı yok.</p>
      }}
    </PlusSayfa>
  )
}

export function Rakipler({ r, kod }: { r: PazarKaydi; kod: string }) {
  const liste = tedarikciler(r, kod), s = satirlar(r).find((x) => x.kod === kod)!
  const enBuyuk = Math.max(...liste.map((t) => t.pay), 1)
  return (
    <section className="genis">
      <h2>{ulkeAdi(kod)} bu ürünü kimden alıyor?</h2>
      {liste.length ? <>
        <p>En büyük {liste.length} tedarikçi ülke. İlk üçünün payı {yuzde(s.ilk3)}.</p>
        <div className="kaydir"><table className="sayisal">
          <thead><tr><th>Tedarikçi</th><th>Pay</th><th>Satış {r.yillar.at(-1)}</th><th>{r.yillar[0]} yılına göre pay</th><th>Birim fiyat</th></tr></thead>
          <tbody>{liste.map((t) => <tr key={t.kod} className={t.kod === 'TR' ? 'secili' : ''}>
            <th scope="row">{ulkeAdi(t.kod)}</th><td className="cubuklu"><i style={{ width: `${(70 * t.pay) / enBuyuk}px` }} />{yuzde(t.pay)}</td><td>{para(t.tutar)}</td>
            <td>{t.payDegisimi === null ? <Bilinmiyor>Kayıt yok</Bilinmiyor> : `${t.payDegisimi > 0 ? '+' : ''}${t.payDegisimi.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} puan`}</td><td>{t.fiyat === null ? <Bilinmiyor /> : birim(t.fiyat)}</td>
          </tr>)}</tbody>
        </table></div>
        {!liste.some((t) => t.kod === 'TR') && <p className="ipucu">Türkiye en büyük {liste.length} tedarikçi arasında değil; payı {yuzde(s.pay)}.</p>}
        <p className="kucuk">Birim fiyat, gümrük kaydındaki tutarın ağırlığa bölümüdür. Ürün karışımı ülkeden ülkeye değiştiği için teklif fiyatı yerine geçmez.</p>
      </> : <p>Bu ülke için tedarikçi kaydı yok.</p>}
    </section>
  )
}

export function Alicilar({ urun, ulke, rapor }: { urun: KayitliUrun; ulke: string; rapor?: boolean }) {
  const liste = useFirmalar(urun.id, ulke)
  const rakip = liste.filter((x) => x.f.tur === 'Rakip üretici'), alici = liste.filter((x) => x.f.tur !== 'Rakip üretici')
  const seg = segmentler(alici.map(firmaOzeti)), ornek = liste.some((x) => !x.f.site), arastirilir = ULKELER.some((u) => u.kod === ulke)
  const ad = (f: Firma) => (f.site ? <a href={f.site} target="_blank" rel="noreferrer">{f.ad}</a> : f.ad)
  return (
    <>
      <Rehber urun={urun} ulke={ulke} />
      <section className="genis">
        <h2>Bulduğunuz alıcılar</h2>
        {ornek && <p className="uyari">Örnek ürünün firmaları kurgudur.</p>}
        {seg.length ? <>
          <p>{ulkeAdi(ulke)} araştırmanızda bulunan {alici.length} firma, alıcı türüne göre. En çok uygun aday: {seg[0].uygun ? seg[0].tur.toLocaleLowerCase('tr') : 'henüz yok'}.</p>
          <div className="kaydir"><table className="sayisal">
            <thead><tr><th>Alıcı türü</th><th>Firma</th><th>Uygun aday</th><th>İletişimi bulunan</th><th>Takipte</th><th>Yoğun şehirler</th></tr></thead>
            <tbody>{seg.map((s) => <tr key={s.tur}><th scope="row">{s.tur}</th><td>{s.firma}</td><td>{s.uygun}</td><td>{s.iletisim}</td><td>{s.takipte}</td><td>{s.sehirler.length ? s.sehirler.map(([x, n]) => `${x} (${n})`).join(', ') : <Bilinmiyor />}</td></tr>)}</tbody>
          </table></div>
          <p className="kucuk">Tablo yalnızca araştırmada bulunan firmaları sayar; birkaç kategorisi olan firma her satırında yer alır. Pazarın tamamını göstermez.</p>
        </> : <p>{ulkeAdi(ulke)} için bulunmuş alıcı yok.{!rapor && arastirilir && <> <a href="#kesif" onClick={() => guncelle({ ulkeler: [ulke], secili: urun.id })}>Bu ülkede firma araştırın</a></>}{!arastirilir && ' Firma araştırması bu ülkede henüz açık değil.'}</p>}
      </section>
      <section className="genis">
        <h2>Aynı ürünü üreten firmalar</h2>
        {rakip.length ? <ul className="kaynak">{rakip.map(({ f }) => <li key={f.id}><b>{ad(f)}</b><span>{f.sehir}. {f.urun[urun.id].neden || f.ozet}</span></li>)}</ul> : <p>Araştırmada {ulkeAdi(ulke)} içinde aynı ürünü ürettiği görülen firma yok. Bu, rakip olmadığı anlamına gelmez.</p>}
      </section>
    </>
  )
}
