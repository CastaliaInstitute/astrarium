const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:8651/'
;(async () => {
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 700 },
    })
    let fail
    const pending = new Promise((resolve) => {
      fail = resolve
    })
    await page.route('**/site.bin', async (route) => {
      await pending
      await route.fulfill({ status: 503, body: 'Unavailable' })
    })
    await page.goto(url + '?still', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body[data-boarding] canvas')
    assert.equal(await page.locator('#status').isVisible(), false)
    assert.equal(await page.locator('body').getAttribute('data-ready'), null)
    console.log('Boarding rendered with model download held')
    await page.keyboard.press('Digit4')
    await page.waitForSelector('#status:visible')
    fail()
    await page.waitForSelector('#status button')
    assert.match(await page.locator('#status').innerText(), /503/)
    console.log('Retry control available after 503')
    await page.unroute('**/site.bin')
    await page.locator('#status button').click()
    await page.waitForSelector('body[data-ready]', { timeout: 90000 })
    console.log('Reload recovered')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
