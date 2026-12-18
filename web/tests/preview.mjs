import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
try {
  const page = await b.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.goto(process.env.APP_URL || "http://127.0.0.1:38172");
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [900, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator(".tile").first().waitFor({ timeout: 5000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "../.local/" + width + ".png" });
    await page.locator(".product").first().click();
    await page.getByText("590 ₽", { exact: true }).waitFor({ timeout: 5000 });
    await page.screenshot({ path: "../.local/config" + width + ".png" });
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.scrollTo(0, 0));
  }
} finally {
  await b.close();
}
