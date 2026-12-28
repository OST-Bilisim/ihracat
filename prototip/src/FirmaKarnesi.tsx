import { useEffect, useState } from 'react'
import { Baslik, Bilgi, Bilinmiyor, Bos, Rozet } from './ortak'
import { firmaUyumu } from './Kesif'
import { EKSENLER, puanAdi } from './puan'
import { firmaBul, git, guncelle, tarihYaz, urunBul, useDurum } from './durum'
import { olayBildir } from './sunucu'
import { RET_NEDENLERI, turYaz, ULKELER } from './veri'

export function FirmaKarnesi({ id }: { id: string }) {
  const { urunler, secili, takip } = useDurum()
  const [ret, setRet] = useState(false)
  const f = firmaBul(id)
  const urun = urunler.find((u) => u.id === secili)
  const gercek = Boolean(f && urun?.tanim)
  useEffect(() => { if (gercek) olayBildir('karne') }, [id, gercek])
  if (!f || !urun || !f.urun[urun.id]) return <Bos baslik="Firma açılamadı" metin="Firma karnesi, seçtiğiniz ürüne göre hazırlanır." git="kesif" dugme="Firma keşfine git" />

  const { bant } = firmaUyumu(f, urun.id)
  const uu = f.urun[urun.id]
  const izlenen = takip.find((t) => t.firma === f.id && t.urun === urun.id)
  const ozellikler = urunBul(urun.id).ozellikler.filter((o) => o.id !== 'kapasite')
  // Kullanıcı bir değeri değiştirdiyse örnek karşılaştırma artık geçerli değildir.
  const degisti = (o: (typeof ozellikler)[number]) => urun.degerler[o.id] !== o.deger
  const eslesen = ozellikler.filter((o) => uu.teknik?.[o.id]?.[1] === 'uyar' && !degisti(o)).length

  const takibeAl = () => guncelle((d) => ({ takip: [...d.takip, { firma: f.id, urun: urun.id, asama: 'Yeni', notlar: [], hatirlat: '' }] }))
  const ele = (neden: string) => {
    guncelle((d) => ({ elenen: [...d.elenen, { firma: f.id, urun: urun.id, neden }], takip: d.takip.filter((t) => !(t.firma === f.id && t.urun === urun.id)) }))
    git('kesif')
  }
  const adim = f.iletisim === 'Kısıtlı' ? 'Bu firmanın iletişim kanalı kısıtlı. İletişime geçmeden önce izin durumunu netleştirin.'
    : bant === 'yetersiz' ? 'Kaynaklar yeterli değil. Firmanın bu ürünü satın alıp almadığını sitesinden veya telefonla doğrulayın.'
    : f.site ? (f.sinyal ? 'Satın alma sinyalini kaynağından inceleyin ve ilgili teknik föyü hazırlayın.' : 'Kaynakları açıp firmanın hâlâ faal olduğunu ve bu ürünü aldığını doğrulayın.')
    : f.sinyal ? 'Açık ihale ilanını inceleyin ve ilgili teknik föyü hazırlayın.'
    : f.iletisim === 'Bilinmiyor' ? 'Önce firmanın kurumsal iletişim kanalını bulun, sonra teknik föyü hazırlayın.'
    : 'İlgili teknik föyü İngilizce hazırlayın ve ülkenin iletişim kurallarını kontrol edin.'

  return (
    <>
      <a className="geri" href="#kesif">Firma listesine dön</a>
      <Baslik alt={`${turYaz(f)}, ${f.sehir}, ${ULKELER.find((u) => u.kod === f.ulke)!.ad}`} yan={<Rozet bant={bant} />}>{f.ad}{!f.site && ' (kurgusal örnek)'}</Baslik>
      <div className="iki karne">
        <div>
          <section className="neden"><h2>Neden önerildi?</h2><p>{uu.neden}</p><p>{f.ozet}</p></section>
          {uu.eksenler && <section>
            <h2>Uygunluk puanları</h2>
            <ul className="eksenler">{EKSENLER.map(([k, ad]) => {
              const { puan, aciklama } = uu.eksenler![k]
              return <li key={k}><h3>{ad} <span>{puan === null ? 'Bilinmiyor' : `${puanAdi(puan)}, ${puan}/100`}</span></h3><div className="olcek" aria-hidden="true"><i style={{ width: `${puan ?? 0}%` }} /></div>{aciklama.map((x) => <p key={x}>{x}</p>)}</li>
            })}</ul>
            <p className="kucuk">Genel uyumu en zayıf puan belirler. Üçü de en az 75 ise yüksek, en az 50 ise orta uyum yazar.</p>
          </section>}
          <section>
            <h2>Teknik karşılaştırma</h2>
            <p>{eslesen ? `${ozellikler.length} özellikten ${eslesen} tanesi kaynakla eşleşti.` : Object.keys(uu.teknik ?? {}).length ? 'Tam eşleşen özellik yok, kısmen uyanlar aşağıda.' : 'Firmanın teknik ihtiyacını gösteren kaynak bulunamadı. Eşleşme ürün grubuna dayanıyor.'}</p>
            <table>
              <thead><tr><th>Özellik</th><th>Sizin ürününüz</th><th>Firmada görülen</th></tr></thead>
              <tbody>{ozellikler.map((o) => {
                const t = uu.teknik?.[o.id]
                return <tr key={o.id}><th scope="row">{o.ad}</th><td>{urun.degerler[o.id] || <Bilinmiyor />}</td><td>{t ? <>{t[0]}{degisti(o) ? <span className="eslesme kismen">Değeri değiştirdiniz, yeniden karşılaştırılmalı</span> : <span className={`eslesme ${t[1]}`}>{t[1] === 'uyar' ? 'Uyuyor' : 'Kısmen uyuyor'}</span>}</> : <Bilinmiyor />}</td></tr>
              })}</tbody>
            </table>
          </section>
          <section>
            <h2>Kaynaklar</h2>
            <ul className="kaynak">{f.kanit.map((k) => <li key={k.iddia}><b>{k.iddia}</b><span>{k.url ? <a href={k.url} target="_blank" rel="noreferrer">{k.tur}: {new URL(k.url).hostname}</a> : k.tur}, kontrol: {tarihYaz(k.tarih)}</span></li>)}</ul>
          </section>
        </div>
        <aside>
          <dl className="kunye">
            <Bilgi ad="Veri güveni">{f.guven}</Bilgi>
            <Bilgi ad="Satın alma sinyali">{f.sinyal ?? <Bilinmiyor />}</Bilgi>
            <Bilgi ad="Firma ölçeği">{f.olcek ?? <Bilinmiyor />}</Bilgi>
            {f.site ? <>
              <Bilgi ad="Web sitesi"><a href={f.site} target="_blank" rel="noreferrer">{new URL(f.site).hostname}</a></Bilgi>
              <Bilgi ad="Genel e-posta">{f.eposta ? <a href={`mailto:${f.eposta}`}>{f.eposta}</a> : <Bilinmiyor>Sitesinde görülmedi</Bilinmiyor>}</Bilgi>
              <Bilgi ad="Telefon">{f.telefon ?? <Bilinmiyor>Sitesinde görülmedi</Bilinmiyor>}</Bilgi>
              {f.iletisimSayfasi && <Bilgi ad="İletişim"><a href={f.iletisimSayfasi} target="_blank" rel="noreferrer">İletişim sayfasını aç</a></Bilgi>}
            </> : <Bilgi ad="İletişim kanalı">{f.iletisim === 'Bilinmiyor' ? <Bilinmiyor /> : f.iletisim}</Bilgi>}
          </dl>
          <div className="siradaki"><h2>Önerilen adım</h2><p>{adim}</p></div>
          {izlenen ? <a className="dugme" href="#takip">Takipte: {izlenen.asama}</a> : <button onClick={takibeAl}>Takibe al</button>}
          <button className="ikincil" aria-expanded={ret} onClick={() => setRet(!ret)}>Uygun değil</button>
          {ret && <div className="nedenler" role="group" aria-label="Neden uygun değil?"><p>Neden uygun değil?</p>{RET_NEDENLERI.map((n) => <button key={n} className="ikincil" onClick={() => ele(n)}>{n}</button>)}</div>}
          <p className="kucuk">Portal firmaya mesaj göndermez. İletişimi siz yürütürsünüz.</p>
        </aside>
      </div>
    </>
  )
}
