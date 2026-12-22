const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ acceptDownloads: true });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:8876/guitar-synth.html");
    await page.click("#start");
    await page.keyboard.down("q");
    await page.keyboard.down("w");
    await page.keyboard.press("ArrowUp");
    assert.match(await page.locator("#log").innerText(), /90 28 64/);
    assert.match(await page.locator("#log").innerText(), /90 2d 64/);
    await page.click("#panic");
    assert.match(await page.locator("#log").innerText(), /80 28 00/);
    await page.keyboard.up("q");
    await page.keyboard.up("w");
    const dl = page.waitForEvent("download");
    await page.click("#export");
    assert.equal((await dl).suggestedFilename(), "astrarium-guitar.mid");
    assert.deepEqual(errors, []);
    console.log("Synth MIDI tests passed");
  } finally {
    await browser.close();
  }
})();
