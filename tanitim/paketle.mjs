// Sayfayı sunucunun gösterebileceği tek HTML dosyasına çevirir: yazı tipleri ve resimler içine gömülür.
// Kullanım: node tanitim/paketle.mjs [çıktı]   (varsayılan: tanitim/dist/tanitim.html)
// Firma araştırması "yakında" mı açık mı: index.html'deki <html data-arastirma="yakinda|acik">. Kullanılmayan cümleler çıktıya girmez.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'

const kok = import.meta.dirname
const cikti = process.argv[2] ?? join(kok, 'dist/tanitim.html')
const TUR = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' }
const gom = (yol) => `data:${TUR[extname(yol)]};base64,${readFileSync(join(kok, yol)).toString('base64')}`

const yazi = readFileSync(join(kok, 'fontlar.css'), 'utf8').replace(/url\(([^)]+)\)/g, (_, y) => `url(${gom(y)})`)
const kaynak = readFileSync(join(kok, 'index.html'), 'utf8')
const durum = kaynak.match(/data-arastirma="(yakinda|acik)"/)?.[1]
if (!durum) throw new Error('index.html: data-arastirma "yakinda" ya da "acik" olmalı')
const cikar = durum === 'acik' ? 'yk' : 'ac'
const html = kaynak
  .replace(new RegExp(`<(span|b) class="(?:[\\w ]+ )?${cikar}">.*?</\\1>`, 'g'), '')
  .replace(/<meta name="claude:search"[^>]*>\n/, '')
  .replace('<title>İhracat Ofisim tanıtım sayfası</title>', '<title>İhracat Ofisim: Dijital dış ticaret ofisiniz.</title>')
  .replace('<link rel="stylesheet" href="fontlar.css">', () => `<style>\n${yazi}</style>`)
  .replace(/(src|href)="([\w/-]+\.(?:svg|jpg|png))"/g, (_, o, y) => `${o}="${gom(y)}"`)
mkdirSync(dirname(cikti), { recursive: true })
writeFileSync(cikti, html)
console.log(cikti, Math.round(html.length / 1024) + ' KB')
