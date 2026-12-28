import { useState } from 'react'
import { Alicilar, PlusSayfa, Rakipler, UlkeDetay, UlkeTablosu, useFirmalar, useRehber } from './Analiz'
import { KAYNAK, satirlar, tedarikciler, ulkeAdi, type PazarKaydi, type Satir } from './analiz'
import { csv, indir, xlsx, type Hucre, type Sayfa } from './disaAktar'
import { bugun, guncelle, tarihYaz, useDurum, type KayitliUrun } from './durum'
import { BANT, Rozet } from './ortak'
import { EKSENLER } from './puan'
import { turYaz } from './veri'
import type { RehberYaniti } from './sunucu'

const BOLUMLER = [['ulkeler', 'Ülke karşılaştırması'], ['detay', 'Ülke ayrıntısı'], ['rakip', 'Rakip ülkeler'], ['alici', 'Alıcı segmentleri ve firmalar']] as const
type Bolum = (typeof BOLUMLER)[number][0]
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const yuvarla = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100)

export function Rapor() {
  return <PlusSayfa baslik="Raporlar" alt={(u) => `${u} için pazar raporu. Excel, CSV ya da PDF olarak alın.`}>{(urun, r) => <Icerik key={urun.id} urun={urun} r={r} />}</PlusSayfa>
}

function Icerik({ urun, r }: { urun: KayitliUrun; r: PazarKaydi }) {
  const { analizUlke, ulkeler } = useDurum()
  const tum = satirlar(r)
  const kod = analizUlke && r.u[analizUlke] ? analizUlke : ulkeler.find((k) => r.u[k]) ?? tum[0]?.kod
  const s = tum.find((x) => x.kod === kod)
  const [acik, setAcik] = useState<Bolum[]>(BOLUMLER.map(([id]) => id))
  const firmalar = useFirmalar(urun.id, kod ?? '').filter((x) => x.bant !== 'liste-disi' || x.takip)
  const { yanit: rehber } = useRehber(urun, kod ?? '')
  if (!s) return <p className="ipucu">Bu kod için ülke kaydı yok.</p>
  const var_ = (b: Bolum) => acik.includes(b)
  const dosya = `ihracat-raporu-${r.hs}-${kod}-${bugun()}`
  const sayfalar = () => raporSayfalari({ urun, r, tum, s, firmalar, acik, rehber })

  return (
    <>
      <div className="arama ekranda">
        <label className="secici" htmlFor="rapor-ulke">Ülke<select id="rapor-ulke" value={kod} onChange={(e) => guncelle({ analizUlke: e.target.value })}>
          {[...tum].sort((a, b) => ulkeAdi(a.kod).localeCompare(ulkeAdi(b.kod), 'tr')).map((x) => <option key={x.kod} value={x.kod}>{ulkeAdi(x.kod)}</option>)}</select></label>
        <fieldset className="secenekler"><legend>Bölümler</legend>{BOLUMLER.map(([id, ad]) => <label key={id} htmlFor={`bolum-${id}`}><input id={`bolum-${id}`} type="checkbox" checked={var_(id)} onChange={(e) => setAcik(e.target.checked ? [...acik, id] : acik.filter((x) => x !== id))} />{ad}</label>)}</fieldset>
        <div className="dugmeler">
          <button disabled={!acik.length} onClick={() => indir(`${dosya}.xlsx`, xlsx(sayfalar()), XLSX)}>Excel indir</button>
          <button className="ikincil" disabled={!acik.length} onClick={() => print()}>PDF olarak kaydet</button>
          <button className="ikincil" disabled={!acik.length} onClick={() => indir(`${dosya}.csv`, csv(sayfalar().flatMap((x, i) => [...(i ? [[]] : []), [x.ad], ...x.satirlar])), 'text/csv;charset=utf-8')}>CSV indir</button>
        </div>
        <p className="kucuk">PDF için açılan pencerede hedef olarak “PDF olarak kaydet” seçin.</p>
      </div>
      <article className="rapor">
        <p className="yazdir">{urun.ad}, {ulkeAdi(s.kod)}. HS {r.hs.slice(0, 4)}.{r.hs.slice(4)}. {tarihYaz(bugun())}</p>
        {var_('detay') && <UlkeDetay r={r} s={s} rapor />}
        {var_('ulkeler') && <section className="genis"><h2>En yüksek puanlı 15 ülke</h2><UlkeTablosu r={r} satir={[...tum.slice(0, 15), ...(tum.indexOf(s) >= 15 ? [s] : [])]} secili={kod} /></section>}
        {var_('rakip') && <Rakipler r={r} kod={s.kod} />}
        {var_('alici') && <>
          <Alicilar urun={urun} ulke={s.kod} rapor />
          {firmalar.length > 0 && <section className="genis"><h2>Firma listesi</h2><div className="kaydir"><table>
            <thead><tr><th>Firma</th><th>Tür ve şehir</th><th>Uyum</th><th>Takip</th></tr></thead>
            <tbody>{firmalar.map(({ f, bant, takip }) => <tr key={f.id}><th scope="row">{f.ad}{f.site ? <small>{new URL(f.site).hostname}</small> : <small>Kurgusal örnek</small>}</th><td>{turYaz(f)}, {f.sehir}</td><td><Rozet bant={bant} /></td><td>{takip?.asama ?? 'Takipte değil'}</td></tr>)}</tbody>
          </table></div></section>}
        </>}
      </article>
    </>
  )
}

interface Girdi { urun: KayitliUrun; r: PazarKaydi; tum: Satir[]; s: Satir; firmalar: ReturnType<typeof useFirmalar>; acik: Bolum[]; rehber?: RehberYaniti }
export function raporSayfalari({ urun, r, tum, s, firmalar, acik, rehber }: Girdi): Sayfa[] {
  const son = r.yillar.at(-1)!, ad = ulkeAdi(s.kod), c: Sayfa[] = []
  if (acik.includes('ulkeler')) c.push({ ad: 'Ülkeler', satirlar: [
    ['Ülke', 'Pazar puanı', `İthalat ${son} (bin $)`, 'Yıllık büyüme (%)', `Türkiye'den ${son} (bin $)`, "Türkiye'nin payı (%)", 'Ortalama fiyat ($/kg)', 'Türk malı fiyatı ($/kg)', 'İlk 3 tedarikçi payı (%)', 'En büyük tedarikçi'],
    ...tum.map((x): Hucre[] => [ulkeAdi(x.kod), x.puan, x.ithalat, yuvarla(x.buyume), x.tr, yuvarla(x.pay), yuvarla(x.fiyat), yuvarla(x.trFiyat), yuvarla(x.ilk3), x.lider && ulkeAdi(x.lider)])] })
  if (acik.includes('detay')) c.push({ ad: `${ad} yıllar`, satirlar: [['Yıl', 'Toplam ithalat (bin $)', "Türkiye'den ithalat (bin $)"], ...r.yillar.map((y, i): Hucre[] => [y, r.u[s.kod][0][i], r.u[s.kod][1][i]])] })
  if (acik.includes('rakip')) c.push({ ad: `${ad} tedarikçiler`, satirlar: [['Tedarikçi', `Satış ${son} (bin $)`, 'Pay (%)', `${r.yillar[0]} yılına göre pay değişimi (puan)`, 'Birim fiyat ($/kg)'],
    ...tedarikciler(r, s.kod).map((t): Hucre[] => [ulkeAdi(t.kod), t.tutar, yuvarla(t.pay), yuvarla(t.payDegisimi), yuvarla(t.fiyat)])] })
  if (acik.includes('alici') && rehber?.segmentler.length) c.push({ ad: `${ad} sektörler`, satirlar: [['Faaliyet alanı', 'Ürünle ilgisi', 'Açık firma rehberindeki kayıt', 'En çok kayıt olan şehirler'], ...rehber.segmentler.map((x): Hucre[] => [x.ad, x.ilgi, x.kayit, x.sehirler.map(([y, n]) => `${y} (${n})`).join(', ') || null])] })
  if (acik.includes('alici')) c.push({ ad: `${ad} firmalar`, satirlar: [['Firma', 'Tür', 'Şehir', 'Uyum', ...EKSENLER.map(([, x]) => `${x} (100 üzerinden)`), 'Neden', 'Web sitesi', 'Genel e-posta', 'Telefon', 'Takip aşaması', 'Hatırlatma', 'Son not', 'Kaynaklar'],
    ...firmalar.map(({ f, bant, takip }): Hucre[] => [f.site ? f.ad : `${f.ad} (kurgusal örnek)`, turYaz(f), f.sehir, BANT[bant], ...EKSENLER.map(([k]) => f.urun[urun.id].eksenler?.[k].puan ?? null), f.urun[urun.id].neden, f.site ?? null, f.eposta ?? null, f.telefon ?? null, takip?.asama ?? null, takip?.hatirlat || null, takip?.notlar[0]?.metin ?? null, f.kanit.map((k) => k.url).filter(Boolean).join(' ') || null])] })
  c.push({ ad: 'Kaynak', satirlar: [['Bilgi', 'Değer'], ['Ürün', urun.ad], ['HS kodu', r.hs], ['Kod sınıflaması', `HS ${r.revizyon}`], ['Ülke', ad], ['Hazırlanma tarihi', bugun()], ['Ticaret verisi', `${KAYNAK.ad}, sürüm ${r.surum}`], ['Adres', KAYNAK.url], ['Lisans', KAYNAK.lisans],
    ...(rehber ? [['Firma rehberi', `Overture Maps, ${rehber.tarih}. Yalnızca web sitesi olan sanayi kayıtları; pazarın tamamı değildir.`]] : []),
    ['Not', 'Boş hücre, kaynakta bilgi bulunmadığını gösterir. Son yılın sayıları sonradan değişebilir.']] })
  return c
}
