// Kontrola SEO, linków i układu wszystkich stron: node tests/seo.cjs <katalog_wyników> <adres_bazowy>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [OUT, BASE] = [process.argv[2], process.argv[3]];
fs.mkdirSync(OUT, { recursive: true });
const SITE = 'https://ewidencjasprzedazy.pl';
let fails = 0;
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const sitemap = await (await fetch(BASE + 'sitemap.xml')).text();
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  check(sitemap.startsWith('<?xml') && urls.length >= 7 && urls.every(u => u.startsWith(SITE + '/')), `sitemap.xml: ${urls.length} adresów bezwzględnych`);
  const robots = await (await fetch(BASE + 'robots.txt')).text();
  check(/User-agent: \*\nAllow: \//.test(robots) && !/Disallow:\s*\/\s*$/m.test(robots) && robots.includes('Sitemap: ' + SITE + '/sitemap.xml'), 'robots.txt: wszystko dozwolone, linia Sitemap');
  for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot', 'Claude-User', 'Applebot']) {
    check(new RegExp(`User-agent: ${bot}\\nAllow: /`).test(robots), `robots.txt: ${bot} dozwolony`);
  }
  const llms = await (await fetch(BASE + 'llms.txt')).text();
  check(llms.startsWith('# ewidencjasprzedazy.pl') && urls.every(u => u === SITE + '/' || llms.includes(u)), 'llms.txt: wszystkie strony z sitemap');
  for (const f of ['manifest.webmanifest', 'og-image.png', 'apple-touch-icon.png', 'favicon.svg', 'favicon-32.png', 'icon-192.png', 'icon-512.png', '.well-known/security.txt']) {
    check((await fetch(BASE + f)).status === 200, `${f}: 200`);
  }

  const browser = await chromium.launch();
  const titles = new Set(), descs = new Set();
  const internal = new Set();
  for (const url of urls.concat([SITE + '/nie-istnieje.html'])) {
    const local = BASE + url.slice(SITE.length + 1);
    for (const [name, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 900 }]]) {
      const ctx = await browser.newContext({ viewport: vp, isMobile: name === 'mobile', reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', e => errs.push(String(e)));
      page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      const resp = await page.goto(local);
      const label = `${url.slice(SITE.length) || '/'} [${name}]`;
      if (url.includes('nie-istnieje')) {
        check(resp.status() === 404 && (await page.locator('a[href="/"]').count()) > 0 && (await page.locator('meta[name=robots]').getAttribute('content')) === 'noindex', `404: status 404, link do narzędzia, noindex ${label}`);
        await ctx.close();
        continue;
      }
      check(resp.status() === 200 && errs.length === 0, `${label}: 200, brak błędów konsoli ${errs.join(' ')}`);
      check(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)) <= vp.width, `${label}: brak poziomego przewijania`);
      if (name === 'mobile') {
        const info = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          title: document.title,
          desc: (document.querySelector('meta[name=description]') || {}).content || '',
          h1: document.querySelectorAll('h1').length,
          canonical: (document.querySelector('link[rel=canonical]') || {}).href || '',
          robots: (document.querySelector('meta[name=robots]') || {}).content || '',
          og: ['og:title', 'og:description', 'og:url', 'og:image', 'og:locale'].map(p => (document.querySelector(`meta[property="${p}"]`) || {}).content || ''),
          tw: (document.querySelector('meta[name="twitter:card"]') || {}).content,
          icons: !!document.querySelector('link[rel=apple-touch-icon]') && !!document.querySelector('link[rel=manifest]'),
          ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent),
          links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
          faq: [...document.querySelectorAll('#faq details')].map(d => ({ q: d.querySelector('summary').textContent.replace('+', '').trim(), a: d.querySelector('p').textContent.replace(/\s+/g, ' ').trim() })),
          updated: (document.body.innerText.match(/Ostatnia aktualizacja: (\d{2}\.\d{2}\.\d{4})/) || [])[1]
        }));
        check(info.lang === 'pl', `${label}: lang=pl`);
        check(info.title.length >= 50 && info.title.length <= 60 && !titles.has(info.title), `${label}: unikalny tytuł ${info.title.length} zn.`);
        check(info.desc.length >= 140 && info.desc.length <= 160 && !descs.has(info.desc), `${label}: unikalny opis ${info.desc.length} zn.`);
        titles.add(info.title); descs.add(info.desc);
        check(info.h1 === 1, `${label}: jeden h1`);
        check(info.canonical === url, `${label}: canonical ${info.canonical}`);
        check(info.robots === 'index,follow', `${label}: brak noindex`);
        check(info.og.every(Boolean) && info.og[4] === 'pl_PL' && info.og[3] === SITE + '/og-image.png' && info.tw === 'summary_large_image' && info.icons, `${label}: Open Graph, Twitter, ikony, manifest`);
        let ld = [];
        try { ld = info.ld.map(t => JSON.parse(t)); } catch (e) { /* błąd składni */ }
        const types = ld.flatMap(l => (l['@graph'] || [l]).map(g => g['@type']));
        check(ld.length === info.ld.length && ld.length > 0, `${label}: JSON-LD poprawny (${types.join(', ')})`);
        const graph = ld.flatMap(l => l['@graph'] || [l]);
        if (url === SITE + '/') {
          check(['WebSite', 'Organization', 'WebApplication', 'FAQPage'].every(t => types.includes(t)), `${label}: WebSite, Organization, WebApplication, FAQPage`);
          const app = graph.find(g => g['@type'] === 'WebApplication');
          check(app.offers.price === '0' && app.inLanguage === 'pl' && !app.aggregateRating && !app.review, `${label}: WebApplication – cena 0, pl, bez ocen`);
          const n = x => x.replace(/\s+/g, ' ').trim();
          const faqLd = graph.find(g => g['@type'] === 'FAQPage').mainEntity.map(q => ({ q: n(q.name), a: n(q.acceptedAnswer.text) }));
          check(info.faq.length >= 8 && info.faq.length <= 12 && JSON.stringify(faqLd) === JSON.stringify(info.faq.map(f => ({ q: n(f.q), a: n(f.a) }))), `${label}: FAQPage = widoczne FAQ (${info.faq.length} pytań)`);
          check(info.updated === '14.12.2026' && app.dateModified === '2026-12-14', `${label}: „Ostatnia aktualizacja” = dateModified`);
        } else {
          check(types.includes('BreadcrumbList'), `${label}: BreadcrumbList`);
          const main = graph.find(g => g['@type'] !== 'BreadcrumbList');
          const [d, m, y] = (info.updated || '').split('.');
          check(main && main.dateModified === `${y}-${m}-${d}`, `${label}: ${main && main['@type']} – dateModified = „Ostatnia aktualizacja”`);
        }
        const sister = info.links.filter(h => h.includes('kalkulatorodprawy.pl'));
        check(sister.length === 1, `${label}: dokładnie 1 link do kalkulatorodprawy.pl`);
        info.links.filter(h => h.startsWith('/') || h.startsWith('#')).forEach(h => internal.add(h.startsWith('#') ? url.slice(SITE.length) + h : h));
      }
      await page.screenshot({ path: path.join(OUT, `${name}-${(url.slice(SITE.length + 1) || 'index').replace(/\.html$/, '')}.png`), fullPage: name === 'mobile' });
      await ctx.close();
    }
  }

  // Linki wewnętrzne i kotwice.
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const broken = [];
  for (const href of internal) {
    const [p, hash] = href.split('#');
    const target = BASE + (p ? p.replace(/^\//, '') : '');
    const r = await fetch(target);
    if (r.status !== 200) { broken.push(`${href} → ${r.status}`); continue; }
    if (hash) {
      await page.goto(target);
      if (!(await page.locator('#' + hash).count())) broken.push(`${href} → brak kotwicy`);
    }
  }
  check(broken.length === 0, `linki wewnętrzne (${internal.size}): ${broken.join(', ') || 'wszystkie działają'}`);

  // Treść bez JavaScript.
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const np = await nojs.newPage();
  await np.goto(BASE);
  const txt = (await np.locator('body').innerText()).replace(/\s+/g, ' ');
  check(txt.includes('Krótka odpowiedź') && txt.includes('Przykład 1') && txt.includes('Najczęstsze pytania') && txt.includes('10 813,50 zł'), 'bez JavaScript: odpowiedź, przykłady i FAQ są widoczne');
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
