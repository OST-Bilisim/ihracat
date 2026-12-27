// Açık kaynak dil modelini bu makinede çalıştırır. Portu dışarı açılmaz; yalnızca aynı Docker ağındaki uygulama çağırır.
// POST /oku { talimat, metin, basla, uzunluk } -> yanıt metni, üretildikçe akar
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { getLlama, LlamaChatSession, resolveChatWrapper } from 'node-llama-cpp'

// Qwen3.5 0.8B (Q4_K_M). 1 GB bellekte çalışması için küçük seçildi. Dosya özetiyle sabitlenir: başka bir içerik inerse kullanılmaz.
const DEPO = 'ai/qwen3.5', OZET = 'bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517'
const klasor = process.env.MODEL_KLASORU || '/model', dosya = join(klasor, 'qwen3.5-0.8b-q4.gguf')

async function indir() {
  if (existsSync(dosya)) return
  mkdirSync(klasor, { recursive: true })
  console.log('Model indiriliyor (0,5 GB). Bu yalnızca ilk açılışta olur.')
  const gecici = `${dosya}.iniyor`
  const { token } = await (await fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${DEPO}:pull`)).json()
  const y = await fetch(`https://registry-1.docker.io/v2/${DEPO}/blobs/sha256:${OZET}`, { headers: { authorization: `Bearer ${token}` } })
  if (!y.ok) throw new Error(`Model indirilemedi: HTTP ${y.status}`)
  await pipeline(Readable.fromWeb(y.body), createWriteStream(gecici))
  const ozet = createHash('sha256')
  await pipeline(createReadStream(gecici), ozet)
  if (ozet.digest('hex') !== OZET) { rmSync(gecici); throw new Error('İnen modelin özeti tutmuyor.') }
  renameSync(gecici, dosya)
}

let durum = 'hazirlaniyor', sira = Promise.resolve(), model, bosta
const BOSTA_KALMA = 10 * 60_000 // bu kadar süre okuma olmazsa model bellekten çıkar
const cekirdek = Number(process.env.OKUYUCU_CEKIRDEK) || Math.min(4, availableParallelism())
const llama = await getLlama({ gpu: false, build: 'never', maxThreads: cekirdek })

async function oku({ talimat, metin, basla, uzunluk }, yaz, signal) {
  clearTimeout(bosta)
  model ??= await llama.loadModel({ modelPath: dosya })
  const baglam = await model.createContext({ contextSize: Math.min(8192, model.tokenize(talimat + metin).length + uzunluk + 200), batchSize: 128 })
  try {
    const oturum = new LlamaChatSession({ contextSequence: baglam.getSequence(), systemPrompt: talimat, chatWrapper: resolveChatWrapper(model) })
    // Yanıtın başı verilir; model düşünme adımına girmeden doğrudan biçime uyar.
    await oturum.prompt(metin, { temperature: 0, maxTokens: uzunluk, budgets: { thoughtTokens: 0 }, responsePrefix: basla, onTextChunk: yaz, signal })
  } finally {
    await baglam.dispose()
    bosta = setTimeout(() => { sira = sira.then(async () => { const m = model; model = null; await m?.dispose() }) }, BOSTA_KALMA)
  }
}

createServer(async (istek, y) => {
  if (istek.url === '/durum') return y.end(durum)
  if (istek.url !== '/oku' || istek.method !== 'POST') return y.writeHead(404).end()
  if (durum !== 'hazir') return y.writeHead(503).end()
  let g = ''; for await (const p of istek) g += p
  const iptal = new AbortController()
  y.on('close', () => { if (!y.writableFinished) iptal.abort(new Error('istek kapandı')) })
  y.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).flushHeaders()
  // Aynı anda tek okuma: işlemci ve bellek sınırlı.
  sira = sira.then(async () => {
    if (iptal.signal.aborted) return
    await oku(JSON.parse(g), (m) => y.write(m), iptal.signal)
    y.end()
  }).catch((e) => { if (!iptal.signal.aborted) console.error(e); y.destroy() })
}).listen(8081)

try {
  await indir()
  durum = 'hazir'
  console.log(`Okuyucu hazır, ${cekirdek} çekirdek.`)
} catch (e) { console.error(e); process.exit(1) }
