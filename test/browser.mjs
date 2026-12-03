import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.on("pageerror", (e) => console.error(e));
  await page.goto("http://localhost:3000/shootr.html");
  await page.waitForSelector(".tag");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/shootr-menu.jpg" });
  await page.click("#deploy");
  await page.waitForTimeout(350);
  console.log(
    "match",
    await page.locator("#alive").innerText(),
    await page.evaluate(() => !!document.pointerLockElement),
  );
  console.log(
    "Frame sample",
    await page.evaluate(async () => {
      const g = window.shootrPractice;
      let before = g.alive.length,
        t = performance.now();
      for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
      return {
        frames: 20,
        ms: Math.round(performance.now() - t),
        before,
        after: g.alive.length,
      };
    }),
  );
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    document.querySelector("dialog").close();
    document.querySelector("#hud").hidden = true;
  });
  for (const [name, coords] of Object.entries({
    ridge: [0, 13.65, 40, 0, 5, -4],
    crossing: [8, 1.65, 9, 2, 8, -2],
    pump: [24, 4.05, 12.8, 24, 3, -5],
    furnace: [-17, 1.65, -17, -16, 2, -8],
  })) {
    await page.evaluate(async ([x, y, z, tx, ty, tz]) => {
      const g = window.shootrPractice;
      Object.assign(g.p, {
        x,
        y: y - 1.65,
        z,
        yaw: Math.atan2(x - tx, z - tz),
      });
      g.pitch = Math.atan2(ty - y, Math.hypot(x - tx, z - tz));
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    }, coords);
    await page.screenshot({ path: "/tmp/shootr-" + name + ".jpg" });
  }
} finally {
  await browser.close();
}
