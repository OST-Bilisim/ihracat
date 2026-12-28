// Google Ads dönüşüm ölçümü ve çerez izni. Etiket yalnızca izin verene, yalnızca ana sayfada ve iki teşekkür sayfasında yüklenir.
// Kaynak: developers.google.com/tag-platform/security/guides/csp ve .../consent (28.12.2026)
import { createHash, randomBytes } from 'node:crypto'
import { kacis } from './http.ts'

export interface Olcum { etiket: string; kayit: string; satis: string; acik: boolean } // kayit ve satis: "AW-123/AbC"
export interface Donusum { hedef: string; no: string; tutar?: number }
export type Izin = 'kabul' | 'red' | null

export const TERCIH = 'cerez'
const GUN180 = 180 * 86_400
export const izin = (cerezler: string | undefined): Izin => { const d = cerezler?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${TERCIH}=`))?.slice(TERCIH.length + 1); return d === 'kabul' || d === 'red' ? d : null }

/** Tercihi yazar. Reddedilince Google'ın bu siteye bıraktığı çerezler de silinir. */
export function tercihCerezleri(kabul: boolean, cerezler: string | undefined, alanAdi: string): string[] {
  const tercih = `${TERCIH}=${kabul ? 'kabul' : 'red'}; Path=/; Max-Age=${GUN180}; HttpOnly; Secure; SameSite=Lax`
  if (kabul) return [tercih]
  const google = (cerezler ?? '').split(';').map((c) => c.trim().split('=')[0]).filter((a) => /^_gcl_\w+$/.test(a))
  return [tercih, ...google.flatMap((a) => [`${a}=; Path=/; Max-Age=0`, `${a}=; Path=/; Domain=${alanAdi}; Max-Age=0`])]
}
/** Yalnızca bu sitedeki bir sayfaya döner. */
export const donusYolu = (yol: string) => (/^\/(?![/\\])[^\s\\]*$/.test(yol) && yol.length < 2000 ? yol : '/')

/** Google'ın verdiği kodun tamamı ya da yalnızca kimliği yapıştırılabilir. */
export const donusumKodu = (metin: string) => metin.match(/AW-\d{6,15}\/[\w-]{5,60}/)?.[0] ?? null
export const etiketKodu = (metin: string) => metin.match(/\b(?:AW-\d{6,15}|GT-[A-Z0-9]{5,15}|G-[A-Z0-9]{6,15})\b/)?.[0] ?? null

const ALANLAR = 'https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://www.google.com https://www.google.com.tr'
const kisa = (m: string) => createHash('sha256').update(m).digest('hex').slice(0, 24)
export const kayitNo = (hesap: string) => `K${kisa(hesap)}`

/** Etiketi ve varsa dönüşümü sayfaya ekler. Kişiye özel reklam izni verilmez; ad, e-posta ve telefon gönderilmez. */
export function etiketle(sayfa: string, kural: string, o: Olcum, d?: Donusum): { sayfa: string; kural: string } {
  const n = randomBytes(16).toString('base64')
  const komut = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'denied',analytics_storage:'denied'});
gtag('js',new Date());gtag('config',${JSON.stringify(o.etiket)},{allow_ad_personalization_signals:false,allow_enhanced_conversions:false});${d ? `
gtag('event','conversion',${JSON.stringify({ send_to: d.hedef, transaction_id: d.no, ...(d.tutar !== undefined && { value: d.tutar, currency: 'TRY' }) })});` : ''}`
  const bas = `<script async nonce="${n}" src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(o.etiket)}"></script><script nonce="${n}">${komut}</script></head>`
  return {
    sayfa: sayfa.replace('</head>', () => bas),
    kural: `${kural.replace("script-src 'none'", 'script-src').replace(/script-src ?/, `script-src 'nonce-${n}' https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com `).replace('img-src data:', `img-src data: ${ALANLAR}`)}; connect-src ${ALANLAR} https://ad.doubleclick.net; frame-src https://www.googletagmanager.com`,
  }
}

const dugmeler = (don: string) => `<form method="post" action="/cerez"><input type="hidden" name="don" value="${kacis(don)}"><button name="izin" value="red">Reddet</button><button name="izin" value="kabul">Kabul et</button></form>`
export const tercihFormu = dugmeler
const BANT = `<style>.cerez-bant{position:fixed;z-index:50;left:0;right:0;bottom:0;background:#fff;color:#191a18;border-top:3px solid #191a18;padding:16px max(20px,5vw);display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center;justify-content:space-between;font:400 16px/1.45 Barlow,'Segoe UI',system-ui,sans-serif}
.cerez-bant p{margin:0;flex:1 1 380px;max-width:76ch}.cerez-bant a{color:inherit}.cerez-bant form{display:flex;gap:10px;margin:0}.cerez-bant button{font:600 16px/1.2 Barlow,'Segoe UI',system-ui,sans-serif;min-height:46px;min-width:116px;padding:0 20px;margin:0;border:2px solid #191a18;border-radius:3px;background:#191a18;color:#fff;cursor:pointer}
.cerez-bag{position:fixed;z-index:40;left:0;bottom:0;background:#fff;color:#191a18;font:400 14px/1 Barlow,'Segoe UI',system-ui,sans-serif;padding:10px 12px}</style>`
/** Tercih yapılmadıysa izin bandı, yapıldıysa tercihi değiştirme bağlantısı. */
export const bant = (sayfa: string, secim: Izin, don: string) => {
  const ek = secim ? '<a class="cerez-bag" href="/cerez">Çerez tercihi</a>'
    : `<section class="cerez-bant" aria-label="Çerez izni"><p>Reklamlarımızın işe yarayıp yaramadığını görmek için Google ölçüm çerezlerini kullanmak istiyoruz. İzin verirseniz ziyaret bilginiz Google’a, yurt dışına iletilir. Reddederseniz site aynen çalışır. <a href="/cerez">Çerez aydınlatma metni</a></p>${dugmeler(don)}</section>`
  const i = sayfa.lastIndexOf('</body>')
  return `${sayfa.slice(0, i)}${BANT}${ek}${sayfa.slice(i)}`
}
