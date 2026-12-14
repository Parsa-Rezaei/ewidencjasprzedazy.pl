// Generuje obraz Open Graph (1200×630) i ikony PNG z SVG. Wymaga Playwright (npx playwright / globalnie).
// Użycie: node scripts/images.cjs
const { chromium } = require('playwright');
const path = require('path');

const root = path.join(__dirname, '..');
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0f766e"/><path d="M9 22V10h4.5a6 6 0 0 1 0 12zm3-3h1.4a3 3 0 0 0 0-6H12z" fill="#fff"/><path d="M20 22V10h2.6l3.4 6.6V10H28v12h-2.4L22 15.2V22z" fill="#fff" opacity=".85"/></svg>';

const og = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; font-family: "DejaVu Sans", "Liberation Sans", Arial, sans-serif; background: #fff; color: #0f172a; padding: 72px 80px; display: flex; flex-direction: column; justify-content: space-between; border-top: 16px solid #0f766e; }
  .top { display: flex; align-items: center; gap: 20px; font-size: 34px; font-weight: 700; }
  .top svg { width: 64px; height: 64px; }
  h1 { font-size: 66px; line-height: 1.1; letter-spacing: -1px; }
  .big { color: #0f766e; }
  p { font-size: 34px; color: #334155; }
  .foot { display: flex; justify-content: space-between; font-size: 28px; color: #475569; }
</style></head><body>
  <div class="top">${LOGO}<span>ewidencjasprzedazy.pl</span></div>
  <div><h1>Działalność nierejestrowana 2026:<br><span class="big">limit 10 813,50 zł na kwartał</span></h1>
  <p style="margin-top:24px">Kalkulator limitu · ewidencja sprzedaży PDF · rachunek bez VAT</p></div>
  <div class="foot"><span>Bezpłatnie, w przeglądarce</span><span>Stan prawny: 2026 r.</span></div>
</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(og);
  await page.screenshot({ path: path.join(root, 'og-image.png') });
  for (const [file, size, pad] of [['favicon-32.png', 32, 0], ['apple-touch-icon.png', 180, 0], ['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 64]]) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    const inner = size - 2 * pad;
    await p.setContent(`<html><body style="margin:0;background:${pad ? '#0f766e' : 'transparent'};display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px">${LOGO.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</body></html>`);
    await p.screenshot({ path: path.join(root, file), omitBackground: !pad });
  }
  await browser.close();
  console.log('Wygenerowano og-image.png i ikony.');
})();
