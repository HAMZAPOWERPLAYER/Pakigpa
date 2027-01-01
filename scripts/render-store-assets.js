/**
 * Renders the store asset mockups (website/shots/*.html) to exact-size PNGs
 * using headless Edge via puppeteer-core.
 *
 * Output -> store/screenshots/*.png + store/feature-graphic.png
 * Run: node scripts/render-store-assets.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const SHOTS_DIR = path.join(__dirname, '..', 'website', 'shots');
const OUT_DIR = path.join(__dirname, '..', 'store');
const SHOT_OUT = path.join(OUT_DIR, 'screenshots');
fs.mkdirSync(SHOT_OUT, { recursive: true });

const EDGE_PATHS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];

async function findEdge() {
  for (const p of EDGE_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Edge not found — install Microsoft Edge or adjust EDGE_PATHS');
}

const JOBS = [
  { html: 'feature-graphic.html', out: 'feature-graphic.png', w: 1024, h: 500 },
  { html: 'shot1-home.html', out: path.join('screenshots', '1-home.png'), w: 1080, h: 2400 },
  { html: 'shot2-planner.html', out: path.join('screenshots', '2-planner.png'), w: 1080, h: 2400 },
  { html: 'shot3-trends.html', out: path.join('screenshots', '3-trends.png'), w: 1080, h: 2400 },
  { html: 'shot4-scales.html', out: path.join('screenshots', '4-scales.png'), w: 1080, h: 2400 },
  { html: 'shot5-dark.html', out: path.join('screenshots', '5-dark-mode.png'), w: 1080, h: 2400 },
];

(async () => {
  const executablePath = await findEdge();
  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb', '--hide-scrollbars'],
  });
  const page = await browser.newPage();

  for (const job of JOBS) {
    const file = path.join(SHOTS_DIR, job.html);
    await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.setViewport({ width: job.w, height: job.h, deviceScaleFactor: 1 });
    await new Promise((r) => setTimeout(r, 250));
    const outPath = path.join(OUT_DIR, job.out);
    await page.screenshot({ path: outPath, clip: { x: 0, y: 0, width: job.w, height: job.h } });
    const size = fs.statSync(outPath).size;
    console.log(`${job.out}  ${job.w}x${job.h}  ${(size / 1024).toFixed(0)} KB`);
  }

  await browser.close();
  console.log('DONE — all store assets rendered to', OUT_DIR);
})().catch((e) => {
  console.error('RENDER FAILED:', e.message);
  process.exit(1);
});
