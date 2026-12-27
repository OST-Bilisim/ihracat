// Ücretsiz deneme için taklit Claude API. Firmalar kurgusaldır. Çalıştırma: npm run taklit
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import type { HamFirma } from './dogrula.ts'

const KATALOG = { urunler: [
  { ad: 'Endüstriyel santrifüj fan', kullanim: 'Fabrika havalandırması ve toz toplama. Tesis kuran firmalar satın alır.', hs: '8414.59', hsAd: 'Diğer fanlar', ozellikler: [{ ad: 'Hava debisi', deger: '1.500–45.000 m³/sa', sayfa: 3 }, { ad: 'Motor gücü', deger: '1,5–55 kW', sayfa: 4 }, { ad: 'Belge', deger: 'CE', sayfa: null }] },
  { ad: 'Aksiyel fan', kullanim: 'Genel havalandırma.', hs: '8414.59', hsAd: 'Diğer fanlar', ozellikler: [{ ad: 'Hava debisi', deger: '800–20.000 m³/sa', sayfa: 7 }] },
] }
const firma = (d: Partial<HamFirma>): HamFirma => ({ ad: '', sehir: 'Bologna', tur: 'Distribütör', site: '', ozet: 'Sanayi tesislerine havalandırma ekipmanı satıyor.', urunPuani: 100, urunNedeni: 'Kataloğunda santrifüj fan grubu var.', rolPuani: 100, teknik: [], sinyal: null, olcek: null, eposta: null, telefon: null, iletisimSayfasi: null, kanit: [], ...d })
const FIRMALAR = { firmalar: [
  firma({ ad: 'Esempio Aria S.r.l.', site: 'https://www.esempio-aria.test', teknik: [{ ozellik: 'Hava debisi', deger: '1.000–60.000 m³/sa', uyum: 'uyar' }], eposta: 'info@esempio-aria.test', telefon: '+39 051 555 0101', iletisimSayfasi: 'https://www.esempio-aria.test/contatti', kanit: [{ iddia: 'Endüstriyel fan ürün grubu', url: 'https://www.esempio-aria.test/', tur: 'Firma sitesi' }, { iddia: 'Merkez adresi ve iletişim', url: 'https://www.esempio-aria.test/contatti', tur: 'Firma sitesi' }] }),
  firma({ ad: 'Prova Impianti S.p.A.', sehir: 'Brescia', tur: 'Proje firması', rolPuani: 75, urunPuani: 75, site: 'https://prova-impianti.test', eposta: 'uydurma@prova-impianti.test', kanit: [{ iddia: 'Fabrika havalandırma projeleri', url: 'https://prova-impianti.test/', tur: 'Firma sitesi' }] }),
  firma({ ad: 'Hayali Firma', site: 'https://hic-gorulmedi.test', kanit: [{ iddia: 'x', url: 'https://hic-gorulmedi.test', tur: 'Firma sitesi' }] }),
] }
const sayfa = (id: string, url: string, data: string) => [
  { type: 'server_tool_use', id, name: 'web_fetch', input: { url } },
  { type: 'web_fetch_tool_result', tool_use_id: id, content: { type: 'web_fetch_result', url, retrieved_at: null, content: { type: 'document', title: null, citations: null, source: { type: 'text', media_type: 'text/plain', data } } } },
]
const ARAMA = [
  { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'distributore ventilatori centrifughi industriali' } },
  { type: 'web_search_tool_result', tool_use_id: 's1', content: ['https://www.esempio-aria.test/', 'https://prova-impianti.test/'].map((url) => ({ type: 'web_search_result', url, title: url, encrypted_content: 'x', page_age: null })) },
  ...sayfa('f1', 'https://www.esempio-aria.test/', 'Ventilatori industriali'),
]
const KAYIT = [...sayfa('f2', 'https://www.esempio-aria.test/contatti', 'Tel +39 051 5550101 info@esempio-aria.test'), { type: 'tool_use', id: 't1', name: 'firmalari_kaydet', input: FIRMALAR }]

export const taklitClaude = (bekle = 0) => createServer(async (istek, y) => {
  let g = ''; for await (const p of istek) g += p
  const b = JSON.parse(g)
  if (istek.url!.includes('count_tokens')) return y.writeHead(200, { 'content-type': 'application/json' }).end('{"input_tokens":12000}')
  const devam = b.messages.length > 1
  const [icerik, neden] = !b.tools ? [[{ type: 'text', text: JSON.stringify(KATALOG) }], 'end_turn'] : devam ? [KAYIT, 'tool_use'] : [ARAMA, 'pause_turn']
  y.writeHead(200, { 'content-type': 'text/event-stream' })
  const olay = (type: string, v: object) => y.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...v })}\n\n`)
  const usage = { input_tokens: 12000, output_tokens: 1, server_tool_use: { web_search_requests: devam || !b.tools ? 0 : 1, web_fetch_requests: 1 } }
  olay('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage } })
  for (const [index, blok] of (icerik as Record<string, unknown>[]).entries()) {
    await new Promise((c) => setTimeout(c, bekle))
    const girdi = 'input' in blok
    olay('content_block_start', { index, content_block: girdi ? { ...blok, input: {} } : blok.type === 'text' ? { type: 'text', text: '' } : blok })
    if (girdi) olay('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(blok.input) } })
    if (blok.type === 'text') olay('content_block_delta', { index, delta: { type: 'text_delta', text: blok.text } })
    olay('content_block_stop', { index })
  }
  olay('message_delta', { delta: { stop_reason: neden, stop_sequence: null }, usage: { ...usage, output_tokens: 3000 } })
  olay('message_stop', {}); y.end()
})
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) taklitClaude(1200).listen(8099, () => console.log('Taklit Claude: http://127.0.0.1:8099'))
