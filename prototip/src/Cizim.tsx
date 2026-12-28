import type { UrunId } from './veri'

/** Ürünlerin ölçülü teknik çizimleri. */
export function Cizim({ urun }: { urun: UrunId }) {
  const ad = { fan: 'Santrifüj fan çizimi', esanjor: 'Plakalı eşanjör çizimi', filtre: 'Torba filtre çizimi' }[urun] ?? 'Katalog sayfası çizimi'
  return (
    <svg className="cizim" viewBox="0 0 320 220" role="img" aria-label={ad}>
      {urun === 'fan' && <Fan />}
      {urun === 'esanjor' && <Esanjor />}
      {urun === 'filtre' && <Filtre />}
      {!['fan', 'esanjor', 'filtre'].includes(urun) && <Katalog />}
    </svg>
  )
}

function Katalog() {
  return (
    <>
      <path className="plaka" d="M118 34H234V200H118z" /><path className="ic" d="M96 20H212V186H96z" />
      <path className="govde" d="M110 34H198V94H110z" /><path className="agiz" d="M178 42h12v12z" />
      <path d="M110 112H198M110 128H198M110 144H198M110 160H164" />
    </>
  )
}
function Fan() {
  const kanat = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <>
      <path className="govde" d="M148 28H262V84H232C240 98 240 112 236 126C226 164 192 186 152 184C106 182 74 148 76 106C78 62 108 32 148 28Z" />
      <path className="agiz" d="M262 22h9v68h-9z" />
      <circle className="ic" cx="152" cy="108" r="52" />
      {kanat.map((a) => <path key={a} className="kanat" d="M152 84Q160 72 154 60" transform={`rotate(${a} 152 108)`} />)}
      <circle className="mil" cx="152" cy="108" r="22" /><circle className="nokta" cx="152" cy="108" r="5" />
      <path className="ayak" d="M104 176L92 200H212L200 174" />
      <path className="eksen" d="M60 108H250M152 14V206" />
      <path className="olcu" d="M288 28V84M282 28h12M282 84h12M92 212H212M92 206v12M212 206v12" />
    </>
  )
}
function Esanjor() {
  return (
    <>
      <path className="ayak" d="M52 24h216v10H52zM52 186h216v10H52z" />
      <path className="govde" d="M66 34h26v152H66zM206 34h26v152h-26z" />
      {Array.from({ length: 14 }, (_, i) => <path key={i} className={i % 2 ? 'plaka' : 'ic'} d={`M${94 + i * 8} 42h6v136h-6z`} />)}
      <path className="agiz" d="M44 54h22v18H44zM44 146h22v18H44zM232 54h22v18h-22zM232 146h22v18h-22z" />
      <path className="eksen" d="M30 63H270M30 155H270" />
      <path className="olcu" d="M290 34V186M284 34h12M284 186h12M66 210H232M66 204v12M232 204v12" />
    </>
  )
}
function Filtre() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => <path key={i} className={i % 2 ? 'ic' : 'govde'} d={`M96 ${36 + i * 30}C160 ${30 + i * 30} 220 ${38 + i * 30} 258 ${49 + i * 30}C220 ${62 + i * 30} 160 ${70 + i * 30} 96 ${64 + i * 30}Z`} />)}
      <path className="ayak" d="M78 26h20v164H78z" /><path className="agiz" d="M72 20h8v176h-8z" />
      <path className="eksen" d="M50 108H280" />
      <path className="olcu" d="M48 26V190M42 26h12M42 190h12M78 210H258M78 204v12M258 204v12" />
    </>
  )
}
