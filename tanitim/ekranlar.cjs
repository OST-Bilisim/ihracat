// Portalın ekran görüntülerini tanitim/ekran/ içine çeker.
// Önce: npm --prefix prototip run build. Sonra: node tanitim/ekranlar.cjs (playwright gerekir)
const { chromium } = require('playwright')
const path = require('path')
;(async () => {
  const b = await chromium.launch({ args: ['--lang=tr-TR'], env: { ...process.env, LANGUAGE: 'tr', LANG: 'tr_TR.UTF-8' } })
  const p = await b.newPage({ viewport: { width: 1000, height: 900 }, colorScheme: 'light', deviceScaleFactor: 1.6, locale: 'tr-TR' })
  const git = async (h) => { await p.evaluate((x) => { location.hash = x }, h); await p.waitForTimeout(400) }
  const cek = async (ad, y = 50) => {
    await p.waitForTimeout(400)
    await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0) })
    await p.screenshot({ path: path.join(__dirname, 'ekran', ad + '.jpg'), type: 'jpeg', quality: 84, clip: { x: 217, y, width: 783, height: 590 } })
  }
  await p.goto('file://' + path.join(__dirname, '../prototip/dist/index.html'))
  await p.click('text=Endüstriyel santrifüj fan')
  await p.waitForSelector('text=Ürünü onayla', { timeout: 20000 })
  await cek('urun')
  await p.click('main input[type=checkbox]')
  await p.click('text=Ürünü onayla')
  await p.waitForTimeout(400)
  await git('kesif')
  if (!(await p.isChecked('#ulke-IT'))) await p.click('#ulke-IT')
  await p.click('main button:has-text("Firmaları bul")')
  await p.waitForSelector('main a[href="#firma-it1"]', { timeout: 20000 })
  await cek('kesif')
  for (const f of ['it3', 'it2', 'it1']) {
    await git('firma-' + f)
    if (f === 'it1') await cek('karne', 112)
    await p.click('main button:has-text("Takibe al")')
  }
  await git('takip')
  await p.locator('main select').first().selectOption({ index: 2 })
  const not = p.locator('main input[type=text], main input:not([type])').first()
  await not.fill('Fan föyünün İngilizcesi istendi')
  await p.locator('main button:has-text("Ekle")').first().click()
  await p.locator('main input[type=date]').first().fill('2027-01-11')
  await cek('takip')
  await b.close()
})()
