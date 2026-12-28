import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-ext-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-ext-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-ext-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/barlow-semi-condensed/latin-ext-700.css'
import logo from '../../marka/logo-arayuz.svg?raw'
import './stil.css'
import { PazarAnalizi, RakipAnalizi } from './Analiz'
import { Cizim } from './Cizim'
import { FirmaKarnesi } from './FirmaKarnesi'
import { firmaUyumu, Kesif } from './Kesif'
import { Baslik } from './ortak'
import { Paket } from './Paket'
import { Pazar } from './Pazar'
import { Rapor } from './Rapor'
import { Takip } from './Takip'
import { UrunDuzenle, UrunEkle, Urunler } from './Urunler'
import { ARAMA_VAR, aramaAnahtari, EKIP, firmaBul, firmalar, gecerliUlkeler, git, KULLANICI, ODEME_BEKLIYOR, sifirla, tarihYaz, useDurum, UYE, YALNIZ_GORUR } from './durum'
import { baglan, cagir, useSunucu } from './sunucu'
import { REHBER } from './veri'

const MENU = [['panel', 'Ana panel'], ['urunler', 'Ürünlerim'], ['pazar', 'Pazar keşfi'], ['kesif', 'Firma keşfi'], ['takip', 'Satış takibi'], ['analiz', 'Pazar analizi'], ['rakip', 'Rakip ve alıcı'], ['rapor', 'Raporlar'], ['rehber', 'Rehber'], ...(UYE ? [['paket', 'Paketim'] as const] : [])] as const

function Uygulama() {
  const [adres, setSayfa] = useState(() => location.hash.slice(1) || 'panel'), sayfa = ODEME_BEKLIYOR ? 'paket' : adres
  const d = useDurum()
  const { kayitHatasi } = useSunucu()
  useEffect(() => {
    const f = () => { setSayfa(location.hash.slice(1) || 'panel'); scrollTo(0, 0); requestAnimationFrame(() => document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  // Telefonda menü yana kayar; etkin sayfa görünür kalsın.
  useEffect(() => {
    const a = document.querySelector<HTMLElement>('nav [aria-current]')
    if (a) a.parentElement!.scrollLeft = a.offsetLeft - 16
  }, [sayfa])
  const etkin = sayfa.startsWith('firma-') ? 'kesif' : sayfa.startsWith('urun-') ? 'urunler' : sayfa
  const sayi: Record<string, number> = { urunler: d.urunler.length, takip: d.takip.length }

  return (
    <div className="kabuk">
      <div className="yan">
        <a className="marka" href="#panel" aria-label="İhracat Ofisim, ana panel" dangerouslySetInnerHTML={{ __html: logo }} />
        <nav aria-label="Ana menü">{MENU.filter(([id]) => !ODEME_BEKLIYOR || id === 'paket').map(([id, ad]) => <a key={id} href={`#${id}`} aria-current={etkin === id ? 'page' : undefined}>{ad}{sayi[id] ? <b>{sayi[id]}</b> : null}</a>)}</nav>
      </div>
      <div className="govde-alan">
        <div className="ornek">
          <span>{!ODEME_BEKLIYOR && <>Örnek ürünlerin firmaları, sayıları ve kaynakları kurgudur.{KULLANICI && ' Kendi kataloğunuzu yapay zekâ okur, hata yapabilir; PDF ile karşılaştırın.'}{ARAMA_VAR && ' İletişime geçmeden önce firmanın kaynağını kontrol edin.'}</>}</span>
          <div>{!ODEME_BEKLIYOR && !d.okunan.length && !d.urunler.some((u) => u.tanim) && <button className="metin" onClick={() => { sifirla(); git('panel') }}>Baştan başla</button>}
            {EKIP && <a className="metin dugme" href="/yonetim">Yönetim paneli</a>}
            {KULLANICI && <form method="post" action="/cikis"><button className="metin">Çıkış yap</button></form>}</div>
        </div>
        {YALNIZ_GORUR && <p className="uyari kayit">Bu hesapta yalnızca görüntüleme yetkiniz var. Yaptığınız değişiklikler kaydedilmez.</p>}
        {kayitHatasi && <p className="uyari kayit" role="alert">Son değişiklikler kaydedilemedi. İnternet bağlantınızı kontrol edin; sayfayı kapatmayın.</p>}
        {DOGRULA && <EpostaHatirlatma eposta={DOGRULA} />}
        <main key={sayfa}>
          {sayfa === 'urunler' ? <Urunler /> : sayfa === 'urun-ekle' ? <UrunEkle />
            : sayfa === 'urun-duzenle' && d.secili ? <UrunDuzenle id={d.secili} />
            : sayfa === 'pazar' ? <Pazar /> : sayfa === 'kesif' ? <Kesif /> : sayfa === 'takip' ? <Takip /> : sayfa === 'rehber' ? <Rehber /> : sayfa === 'paket' && UYE ? <Paket />
            : sayfa === 'analiz' ? <PazarAnalizi /> : sayfa === 'rakip' ? <RakipAnalizi /> : sayfa === 'rapor' ? <Rapor />
            : sayfa.startsWith('firma-') ? <FirmaKarnesi id={sayfa.slice(6)} />
            : d.urunler.length ? <Panel /> : <UrunEkle />}
        </main>
      </div>
    </div>
  )
}

/** Doğrulanmamış e-posta adresi; portalı kullanmaya engel değildir. */
const DOGRULA = document.documentElement.dataset.dogrula
function EpostaHatirlatma({ eposta }: { eposta: string }) {
  const [sonuc, setSonuc] = useState(''), [suruyor, setSuruyor] = useState(false)
  async function gonder() {
    setSuruyor(true)
    try { const { dogrulandi } = await cagir<{ dogrulandi: boolean }>('/api/dogrulama', { method: 'POST' }); setSonuc(dogrulandi ? 'Adresiniz doğrulandı, teşekkürler.' : 'Yeni bağlantı gönderildi. Birkaç dakikada gelmezse istenmeyen klasörüne bakın.') } catch (e) { setSonuc((e as Error).message) } finally { setSuruyor(false) }
  }
  return <div className="uyari kayit" role="status">{sonuc || <><b>{eposta}</b> adresini doğrulayın: size gönderdiğimiz e-postadaki bağlantıya basın. <button className="metin" disabled={suruyor} onClick={gonder}>Yeniden gönder</button></>}</div>
}

function Panel() {
  const { urunler, secili, ulkeler: tumUlkeler, aranan, takip, elenen } = useDurum()
  const urun = urunler.find((u) => u.id === secili) ?? urunler[0], kendi = Boolean(urun.tanim)
  const ulkeler = gecerliUlkeler(urun, tumUlkeler)
  const arandi = kendi ? firmalar().some((f) => ulkeler.includes(f.ulke) && f.urun[urun.id]) : aranan === aramaAnahtari(urun.id, ulkeler)
  const adaylar = arandi ? firmalar().filter((f) => ulkeler.includes(f.ulke) && f.urun[urun.id] && firmaUyumu(f, urun.id).bant !== 'liste-disi' && !elenen.some((e) => e.firma === f.id && e.urun === urun.id)) : []
  const hatirlatma = takip.filter((t) => t.hatirlat).sort((a, b) => a.hatirlat.localeCompare(b.hatirlat))
  const [baslik, metin, hedef, dugme] =
    kendi && !ARAMA_VAR ? ['Ürününüz kaydedildi', 'Kataloğunuzdan okunan bilgileri istediğiniz zaman düzeltebilirsiniz. Kendi ürününüz için firma araştırması henüz açık değil.', 'urunler', 'Ürünlerimi aç']
    : !ulkeler.length ? ['Sıradaki adım: ülke seçin', kendi ? 'Alıcı aramak istediğiniz ülkeleri seçin.' : 'Ürününüz için ülkeleri karşılaştırın ve satmak istediğiniz yeri seçin.', 'pazar', kendi ? 'Ülke seç' : 'Ülkeleri karşılaştır']
    : !arandi ? ['Sıradaki adım: firma arayın', 'Ülkeyi seçtiniz. Şimdi ürününüzü satın alabilecek firmaları bulun.', 'kesif', 'Firmaları bul']
    : !takip.length ? ['Sıradaki adım: firmaları inceleyin', `${adaylar.length} aday bulundu. Uygun olanları takibe alın.`, 'kesif', 'Adayları incele']
    : ['Sıradaki adım: takip', `${takip.length} firma izliyorsunuz. Aşamaları ve notları güncel tutun.`, 'takip', 'Takibi aç']
  return (
    <>
      <Baslik>Ana panel</Baslik>
      <section className="oncelik"><Cizim urun={urun.id} /><div><p>{urun.ad}</p><h2>{baslik}</h2><p>{metin}</p><a className="dugme" href={`#${hedef}`}>{dugme}</a></div></section>
      <dl className="sayilar">
        <div><dt>Ürün</dt><dd>{urunler.length}</dd></div>
        <div><dt>Son aramadaki aday</dt><dd>{arandi ? adaylar.length : '–'}</dd></div>
        <div><dt>Takipteki firma</dt><dd>{takip.length}</dd></div>
      </dl>
      <section><h2>Yaklaşan hatırlatmalar</h2>
        {hatirlatma.length ? <ul className="kaynak">{hatirlatma.map((t) => <li key={t.firma + t.urun}><b>{firmaBul(t.firma)!.ad}</b><span>{tarihYaz(t.hatirlat)}, {t.asama}</span></li>)}</ul> : <p>Hatırlatma yok. Satış takibinde firmalara tarih ekleyebilirsiniz.</p>}
      </section>
    </>
  )
}

function Rehber() {
  return (
    <>
      <Baslik alt="Resmî kaynaklara bağlantılar. Belge, vergi ve gümrük kararlarında uzmana danışın.">Rehber</Baslik>
      <ul className="liste rehber">{REHBER.map((r) => <li key={r.url}><div className="esnek"><h2>{r.baslik}</h2><p>{r.aciklama}</p></div><a href={r.url} target="_blank" rel="noreferrer">{r.ad}</a></li>)}</ul>
    </>
  )
}

const kok = createRoot(document.getElementById('root')!)
if (KULLANICI) baglan().then(() => kok.render(<StrictMode><Uygulama /></StrictMode>), () => kok.render(<p style={{ padding: 24 }}>Bilgileriniz yüklenemedi. Sayfayı yenileyin.</p>))
else kok.render(<StrictMode><Uygulama /></StrictMode>)
