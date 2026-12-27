import { useState } from 'react'
import { Baslik, Bos } from './ortak'
import { bugun, firmaBul, GERCEK, guncelle, tarihYaz, useDurum, type Takip as Kayit } from './durum'
import { ASAMALAR, ULKELER, type Asama } from './veri'

const firma = (id: string) => firmaBul(id)!
const ulke = (kod: string) => ULKELER.find((u) => u.kod === kod)!.ad

export function Takip() {
  const { takip, urunler } = useDurum()
  const [asama, setAsama] = useState<Asama | null>(null)
  const [csv, setCsv] = useState(false)
  if (!takip.length) return <Bos baslik="Takipte firma yok" metin="Uygun bulduğunuz firmaları takibe alın. Notlarınız ve bir sonraki adım burada durur." git="kesif" dugme="Firma bul" />

  const urunAdi = (id: string) => urunler.find((u) => u.id === id)?.ad ?? ''
  const degistir = (k: Kayit, yeni: Partial<Kayit>) => guncelle((d) => ({ takip: d.takip.map((t) => (t.firma === k.firma && t.urun === k.urun ? { ...t, ...yeni } : t)) }))
  const gorunen = takip.filter((t) => !asama || t.asama === asama)
  const kullanilan = ASAMALAR.filter((a) => takip.some((t) => t.asama === a))

  return (
    <>
      <Baslik alt={`${takip.length} firma izleniyor`} yan={<button className="ikincil" aria-expanded={csv} onClick={() => setCsv(!csv)}>Listeyi dışa aktar</button>}>Satış takibi</Baslik>
      {csv && <Csv satirlar={[['Firma', 'Ülke', 'Tür', 'Ürün', 'Aşama', 'Hatırlatma', 'Son not', ...(GERCEK ? ['Web sitesi', 'E-posta', 'Telefon'] : [])], ...takip.map((t) => { const f = firma(t.firma); return [f.ad, ulke(f.ulke), f.tur, urunAdi(t.urun), t.asama, t.hatirlat, t.notlar[0]?.metin ?? '', ...(GERCEK ? [f.site ?? '', f.eposta ?? '', f.telefon ?? ''] : [])] })]} />}
      <div className="asamalar" role="group" aria-label="Aşamaya göre göster">
        <button aria-pressed={!asama} onClick={() => setAsama(null)}>Tümü <b>{takip.length}</b></button>
        {kullanilan.map((a) => <button key={a} aria-pressed={asama === a} onClick={() => setAsama(a)}>{a} <b>{takip.filter((t) => t.asama === a).length}</b></button>)}
      </div>
      <ul className="liste takipler">
        {(gorunen.length ? gorunen : takip).map((t) => <Satir key={t.firma + t.urun} k={t} urun={urunAdi(t.urun)} degistir={(y) => degistir(t, y)} />)}
      </ul>
    </>
  )
}

function Satir({ k, urun, degistir }: { k: Kayit; urun: string; degistir: (y: Partial<Kayit>) => void }) {
  const [not, setNot] = useState('')
  const f = firma(k.firma), id = `${k.firma}-${k.urun}`
  const gecikti = k.hatirlat && k.hatirlat < bugun()
  return (
    <li>
      <div className="esnek">
        <h2><a href={`#firma-${f.id}`} onClick={() => guncelle({ secili: k.urun })}>{f.ad}</a></h2>
        <p className="yer">{f.tur}, {ulke(f.ulke)}. {urun}</p>
        {k.asama === 'İletişim reddi' && <p className="uyari">Bu firma iletişim istemiyor. Yeniden iletişime geçmeyin.</p>}
        <form className="not" onSubmit={(e) => { e.preventDefault(); if (not.trim()) { degistir({ notlar: [{ metin: not.trim(), tarih: bugun() }, ...k.notlar] }); setNot('') } }}>
          <label className="gizli" htmlFor={`not-${id}`}>{f.ad} için not</label>
          <input id={`not-${id}`} value={not} onChange={(e) => setNot(e.target.value)} placeholder="Not ekleyin" /><button className="ikincil">Ekle</button>
        </form>
        {k.notlar.length > 0 && <ul className="notlar">{k.notlar.map((n, i) => <li key={i}><span>{tarihYaz(n.tarih)}</span>{n.metin}</li>)}</ul>}
      </div>
      <div className="kontrol">
        <label htmlFor={`asama-${id}`}>Aşama<select id={`asama-${id}`} value={k.asama} onChange={(e) => degistir({ asama: e.target.value as Asama })}>{ASAMALAR.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label htmlFor={`hatirlat-${id}`}>Hatırlatma{gecikti ? ' (tarihi geçti)' : ''}<input id={`hatirlat-${id}`} type="date" value={k.hatirlat} disabled={k.asama === 'İletişim reddi'} onChange={(e) => degistir({ hatirlat: e.target.value })} /></label>
        <button className="metin" onClick={() => guncelle((d) => ({ takip: d.takip.filter((t) => !(t.firma === k.firma && t.urun === k.urun)) }))}>Takipten çıkar</button>
      </div>
    </li>
  )
}

function Csv({ satirlar }: { satirlar: string[][] }) {
  const [mesaj, setMesaj] = useState('')
  // =, +, -, @ ile başlayan hücreler tablo programlarında formül sayılmasın.
  const hucre = (h: string) => `"${(/^[=+\-@]/.test(h) ? `'${h}` : h).replaceAll('"', '""')}"`
  const metin = satirlar.map((s) => s.map(hucre).join(';')).join('\n')
  const kopyala = () => navigator.clipboard.writeText(metin).then(() => setMesaj('Kopyalandı. Excel’e yapıştırabilirsiniz.'), () => setMesaj('Kopyalanamadı. Metni seçip elle kopyalayın.'))
  return <section className="csv"><label htmlFor="csv-metin">CSV listesi</label><textarea id="csv-metin" readOnly rows={Math.min(8, satirlar.length + 1)} value={metin} /><div className="dugmeler"><button onClick={kopyala}>Kopyala</button><span role="status">{mesaj}</span></div></section>
}
