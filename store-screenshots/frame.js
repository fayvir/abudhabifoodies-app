// Frames raw captures into App Store images: node store-screenshots/frame.js <dir>
// reads <dir>/raw/raw-{questions,result,saved}.png, writes <dir>/app-store/{6.9in,6.3in,play,foldable-*,tablet-16x9}/*.png.
// Run from the repo root (uses the preinstalled Playwright + Chromium).
const { chromium } = require('playwright');
const path = require('path');
const { pathToFileURL } = require('url');
const base = path.resolve(process.argv[2] || 'store-screenshots/work');
const shots = [
  { n: '01-questions', bg: 't', img: 'raw-questions.png', h: 'Answer a few <em>questions</em>', p: 'Your craving, your budget, your vibe.' },
  { n: '02-result', bg: 'k', img: 'raw-result.png', h: 'Get the <em>best pick</em>', p: 'Hand-picked by you, the Abu Dhabi Foodies community. No more endless scrolling.' },
  { n: '03-saved', bg: 't', img: 'raw-saved.png', h: 'Save it.<br><em>Eat well.</em>', p: 'Keep a list of spots to try and places you’ve been.' },
];
// 'play' is Google Play's phone slot (1080x1920); the same frame, so both stores match.
// Google Play's other slots: foldable (unfolded 1:1 and 4:3, folded outer screen 10:16) and 7"/10" tablets (16:9 serves both).
// `dpr` picks the output pixels: w*dpr x h*dpr.
const sizes = [
  { dir: '6.9in', w: 440, h: 956 }, { dir: '6.3in', w: 402, h: 874 }, { dir: 'play', w: 360, h: 640 },
  { dir: 'foldable-1x1', w: 800, h: 800, dpr: 2 }, { dir: 'foldable-4x3', w: 800, h: 600, dpr: 2 },
  { dir: 'foldable-10x16', w: 500, h: 800, dpr: 2 }, { dir: 'tablet-16x9', w: 1280, h: 720, dpr: 2 },
];
for (const s of sizes) require('fs').mkdirSync(path.join(base, 'app-store', s.dir), { recursive: true });
(async () => {
  // Behind a proxy (HTTPS_PROXY) the web fonts in frame.html need it; localhost never does.
  const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  for (const s of sizes) {
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr || 3 });
    for (const shot of shots) {
      const u = pathToFileURL(path.join(__dirname, 'frame.html'));
      for (const k of ['bg', 'h', 'p']) u.searchParams.set(k, shot[k]);
      u.searchParams.set('img', pathToFileURL(path.join(base, 'raw', shot.img)).href);
      await page.goto(u.href);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => document.getElementById('img').complete);
      if (!(await page.evaluate(() => document.getElementById('img').naturalWidth > 0))) throw new Error(`missing raw capture: ${shot.img}`);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(base, 'app-store', s.dir, shot.n + '.png') });
    }
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
