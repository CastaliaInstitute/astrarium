const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 860 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.pad = {
        id: "GHL Gazell Lab",
        index: 0,
        buttons: Array.from({ length: 14 }, () => ({
          pressed: false,
          value: 0,
        })),
        axes: [0, 0],
      };
      navigator.getGamepads = () => [window.pad];
    });
    await page.goto(process.argv[2] || "http://127.0.0.1:8876/guitar.html");
    const text = (s) => page.locator(s).innerText();
    const press = async (i) => {
      await page.evaluate((i) => (window.pad.buttons[i].pressed = true), i);
      await page.waitForTimeout(100);
      await page.evaluate((i) => (window.pad.buttons[i].pressed = false), i);
      await page.waitForTimeout(100);
    };
    await page.waitForSelector("#pads button");
    await page.waitForTimeout(300);
    await page.screenshot({ path: "/tmp/guitar-desktop.png" });
    await press(2);
    assert.equal(await text("#readout"), "Earth");
    await press(8);
    await page.keyboard.press("q");
    await page.keyboard.press("ArrowUp");
    assert.match(await text("#readout"), /Betelgeuse · Alnilam/);
    await press(7);
    assert.equal(await text("#readout"), "Betelgeuse");
    await page.click("#setup");
    await page.locator("#bindings button").first().click();
    await page.waitForTimeout(100);
    await press(13);
    await page.click("dialog form button");
    await page.waitForTimeout(100);
    await page.click("#clear");
    await press(13);
    assert.equal(await text("#readout"), "Betelgeuse");
    await page.keyboard.press("3");
    await page.locator("#pads button").nth(5).click();
    assert.equal(await text("#readout"), "Rose");
    await page.keyboard.press("Space");
    assert.equal(await text("#pause"), "Resume");
    await page.keyboard.press("Space");
    const opening = page.waitForEvent("popup");
    await page.click("#window");
    const mirror = await opening;
    await mirror.waitForSelector("canvas");
    await mirror.waitForFunction(
      () => document.querySelector("canvas").width > 300,
    );
    assert.equal(await mirror.locator("body").innerText(), "");
    await mirror.close();
    await page.click("#project");
    await page.waitForTimeout(150);
    assert.equal(await page.locator("nav").isVisible(), false);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    await page.evaluate(() => (window.pad = null));
    await page.waitForTimeout(100);
    assert.match(await text("#status"), /Keyboard/);
    await page.setViewportSize({ width: 375, height: 800 });
    await page.keyboard.press("2");
    await page.waitForTimeout(180);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.screenshot({ path: "/tmp/guitar-mobile.png", fullPage: true });
    assert.deepEqual(errors, []);
    console.log("Guitar skies passed");
  } finally {
    await browser.close();
  }
})();
