// Firma sitelerinden sayfa indirir. Yalnızca dış internetteki 80/443 portlarına gider; iç ağ adreslerine bağlanmaz.
import { lookup as dnsAra } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'

const KENDINI_TANIT = 'IhracatOfisimBot/1.0 (+https://ihracatofisim.com)'
const EN_COK = 900_000, SURE = 9000

const ic = new BlockList()
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) ic.addSubnet(a, n)
/** IPv6'da yalnızca genel adres aralığı (2000::/3) kabul edilir; 6to4 ve NAT64 iç adres taşıyabilir. */
const dis = new BlockList(); dis.addSubnet('2000::', 3, 'ipv6')
const tasiyan = new BlockList(); tasiyan.addSubnet('2002::', 16, 'ipv6'); tasiyan.addSubnet('2001::', 32, 'ipv6')
export const icAdres = (ip: string) => (isIP(ip) === 4 ? ic.check(ip) : !dis.check(ip, 'ipv6') || tasiyan.check(ip, 'ipv6'))

// Denetlenen adres ile bağlanılan adres aynıdır; ad sonradan iç adrese çevrilemez.
const guvenliAra: LookupFunction = (ad, secenek, geri) => dnsAra(ad, { ...secenek, all: true }, (hata, adresler) => {
  if (hata) return geri(hata, '', 4)
  if (!adresler.length || adresler.some((a) => icAdres(a.address))) return geri(Object.assign(new Error('İç ağ adresi'), { code: 'EACCES' }), '', 4)
  if (secenek.all) geri(null, adresler); else geri(null, adresler[0].address, adresler[0].family)
})

export interface Sayfa { url: string; html: string }
export type Getir = (url: string) => Promise<Sayfa | null>

function tek(u: URL): Promise<{ yer?: string; html?: string } | null> {
  return new Promise((coz) => {
    const bitir = (v: { yer?: string; html?: string } | null) => { clearTimeout(sure); coz(v); istek.destroy() }
    const istek = (u.protocol === 'https:' ? https : http).request(u, {
      lookup: guvenliAra, headers: { 'user-agent': KENDINI_TANIT, accept: 'text/html,text/plain;q=0.8', 'accept-encoding': 'identity' },
    }, (y) => {
      const kod = y.statusCode ?? 0, tur = y.headers['content-type'] ?? ''
      if (kod >= 300 && kod < 400 && y.headers.location) return bitir({ yer: y.headers.location })
      if (kod !== 200 || !/^text\/(html|plain)|xhtml/i.test(tur)) return bitir(null)
      const parca: Buffer[] = []; let boy = 0
      const tamam = () => {
        const b = Buffer.concat(parca)
        const kume = /charset=["']?([\w-]+)/i.exec(tur)?.[1] ?? /charset=["']?([\w-]+)/i.exec(b.subarray(0, 3000).toString('latin1'))?.[1] ?? 'utf-8'
        let html: string
        try { html = new TextDecoder(kume).decode(b) } catch { html = b.toString('utf8') }
        bitir({ html })
      }
      y.on('data', (p: Buffer) => { parca.push(p); boy += p.length; if (boy > EN_COK) tamam() })
      y.on('end', tamam); y.on('error', () => bitir(null))
    })
    const sure = setTimeout(() => bitir(null), SURE)
    istek.on('error', () => bitir(null)); istek.end()
  })
}
export const getir: Getir = async (adres) => {
  let u = new URL(adres)
  for (let i = 0; i < 5; i++) {
    if (!/^https?:$/.test(u.protocol) || u.port || u.username || (isIP(u.hostname.replace(/[[\]]/g, '')) !== 0)) return null
    const y = await tek(u)
    if (!y?.yer) return y?.html === undefined ? null : { url: u.href, html: y.html }
    const yeni = URL.parse(y.yer, u.href)
    if (!yeni) return null
    u = yeni
  }
  return null
}

/** robots.txt içinde bize ya da herkese yasaklanan yollar */
export function yasaklar(robots: string): (yol: string) => boolean {
  let ajan: string[] = [], kuralda = false
  const kural: Record<string, [boolean, string][]> = {}
  for (const s of robots.slice(0, 100_000).split(/\r?\n/)) {
    const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^#]*)/i.exec(s)
    if (!m) continue
    const ad = m[1].toLowerCase(), d = m[2].trim()
    if (ad === 'user-agent') { if (kuralda) ajan = []; kuralda = false; ajan.push(d.toLowerCase()) }
    else { kuralda = true; if (d) for (const a of ajan) (kural[a] ??= []).push([ad === 'allow', d]) }
  }
  const liste = Object.entries(kural).find(([a]) => a !== '*' && 'ihracatofisimbot'.includes(a) && a)?.[1] ?? kural['*'] ?? []
  // Joker içeren kuralda jokere kadarki kısım esas alınır; "/*.pdf$" gibi kurallar sayfaları kapsamaz.
  const duzenli = liste.map(([izin, y]): [boolean, string] => [izin, y.split('*')[0].replace(/\$$/, '')]).filter(([, y], i) => y !== '/' || /^\/\*?\$?$/.test(liste[i][1]))
  return (yol) => {
    const uyan = duzenli.filter(([, y]) => yol.startsWith(y)).sort((a, b) => b[1].length - a[1].length || Number(b[0]) - Number(a[0]))[0]
    return uyan ? !uyan[0] : false
  }
}
