// HTML の UI 層を 1 フレームずつ透明 PNG に書き出す（アニメーションの時刻を直接指定するので録画のズレがない）
const { chromium } = require('playwright');
const [W, H, out] = [+process.argv[2], +process.argv[3], process.argv[4]];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + __dirname + "/ui.html");
  require('fs').mkdirSync(out, { recursive: true });
  for (let f = 1; f <= 60; f++) {
    await p.evaluate((ms) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), f / 30 * 1000);
    await p.screenshot({ path: `${out}/u_${String(f).padStart(4, '0')}.png`, omitBackground: true });
  }
  await b.close();
})();
