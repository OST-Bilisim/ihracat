import { useState } from 'react'
import { Baslik, Bilgi, Bilinmiyor, Bos, Rozet } from './ortak'
import { firmaUyumu } from './Kesif'
import { git, guncelle, tarihYaz, useDurum } from './durum'
import { FIRMALAR, RET_NEDENLERI, ULKELER, URUNLER } from './veri'

export function FirmaKarnesi({ id }: { id: string }) {
  const { urunler, secili, takip } = useDurum()
  const [ret, setRet] = useState(false)
  const f = FIRMALAR.find((x) => x.id === id)
  const urun = urunler.find((u) => u.id === secili)
  if (!f || !urun) return <Bos baslik="Firma açılamadı" metin="Firma karnesi, seçtiğiniz ürüne göre hazırlanır." git="kesif" dugme="Firma keşfine git" />

  const { bant } = firmaUyumu(f, urun.id)
  const uu = f.urun[urun.id]
  const izlenen = takip.find((t) => t.firma === f.id && t.urun === urun.id)
  const ozellikler = URUNLER.find((u) => u.id === urun.id)!.ozellikler.filter((o) => o.id !== 'kapasite')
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
    : f.sinyal ? 'Açık ihale ilanını inceleyin ve ilgili teknik föyü hazırlayın.'
    : f.iletisim === 'Bilinmiyor' ? 'Önce firmanın kurumsal iletişim kanalını bulun, sonra teknik föyü hazırlayın.'
    : 'İlgili teknik föyü İngilizce hazırlayın ve ülkenin iletişim kurallarını kontrol edin.'

  return (
    <>
      <a className="geri" href="#kesif">Firma listesine dön</a>
      <Baslik alt={`${f.tur}, ${f.sehir}, ${ULKELER.find((u) => u.kod === f.ulke)!.ad}`} yan={<Rozet bant={bant} />}>{f.ad}</Baslik>
      <div className="iki karne">
        <div>
          <section className="neden"><h2>Neden önerildi?</h2><p>{uu.neden}</p><p>{f.ozet}</p></section>
          <section>
            <h2>Teknik karşılaştırma</h2>
            <p>{eslesen ? `${ozellikler.length} özellikten ${eslesen} tanesi kaynakla eşleşti.` : 'Firmanın teknik ihtiyacını gösteren kaynak bulunamadı. Eşleşme ürün grubuna dayanıyor.'}</p>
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
            <ul className="kaynak">{f.kanit.map((k) => <li key={k.iddia}><b>{k.iddia}</b><span>{k.tur}, kontrol: {tarihYaz(k.tarih)}</span></li>)}</ul>
          </section>
        </div>
        <aside>
          <dl className="kunye">
            <Bilgi ad="Veri güveni">{f.guven}</Bilgi>
            <Bilgi ad="Satın alma sinyali">{f.sinyal ?? <Bilinmiyor />}</Bilgi>
            <Bilgi ad="Firma ölçeği">{f.olcek ?? <Bilinmiyor />}</Bilgi>
            <Bilgi ad="İletişim kanalı">{f.iletisim === 'Bilinmiyor' ? <Bilinmiyor /> : f.iletisim}</Bilgi>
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
