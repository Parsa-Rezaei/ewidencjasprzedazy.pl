const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const [S, BASE] = [process.argv[2], process.argv[3]];
const OUT = path.join(S, 'out');
let fails = 0;
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const norm = s => s.replace(/[\s  ]/g, ' ');
const pdf = f => execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });

async function open(browser, url, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, locale: 'pl-PL', reducedMotion: 'reduce', ...opts });
  const p = await ctx.newPage();
  p.errs = []; p.ext = [];
  p.on('pageerror', e => p.errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('request', r => { if (!r.url().startsWith(BASE) && !/^(blob|data):/.test(r.url())) p.ext.push(r.url()); });
  p.on('dialog', d => d.accept());
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await p.goto(BASE + url);
  return p;
}

(async () => {
  const b = await chromium.launch();
  for (const [name, vp] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const p = await open(b, '', vp);
    await p.waitForSelector('#quarter-cards article');
    const btn = p.locator('a.btn-primary.btn-lg');
    const box = await btn.boundingBox();
    check(box && box.y + box.height <= vp.viewport.height, `${name}: główny przycisk nad linią zgięcia (y=${box && Math.round(box.y)})`);
    check((await p.title()) === 'Działalność nierejestrowana 2026 – limit 10 813,50 zł', `${name}: tytuł strony`);
    check((await p.locator('text=Stan prawny: 2026 r.').count()) >= 1, `${name}: „Stan prawny: 2026 r.”`);
    await btn.click(); await p.waitForTimeout(600);
    await p.fill('#tx-date', '2026-10-05'); await p.fill('#tx-amount', '10000'); await p.click('#tx-submit');
    await p.fill('#tx-date', '2026-10-06'); await p.fill('#tx-amount', '813,50'); await p.click('#tx-submit');
    const q4 = () => p.locator('#quarter-cards article').nth(3).locator('p.text-2xl').innerText();
    check(norm(await q4()) === '10 813,50 zł' && !(await p.locator('#alerts').innerText()).includes('przekroczono limit'), `${name}: 10 813,50 zł = w limicie`);
    await p.fill('#tx-date', '2026-10-07'); await p.fill('#tx-amount', '0,01'); await p.click('#tx-submit');
    const al = norm(await p.locator('#alerts').innerText());
    check(al.includes('przekroczono limit 10 813,50 zł') && al.includes('07.10.2026') && al.includes('14.10.2026'), `${name}: +1 gr → alert, termin CEIDG 14.10.2026`);
    check(await p.locator('#partner-box').isHidden(), `${name}: puste linki partnerskie nie są pokazane`);
    await p.fill('#s-name', 'Zofia Żółkiewska'); await p.fill('#inv-buyer-name', 'Jan Kowalski');
    await p.locator('#inv-items [data-f="name"]').first().fill('Korepetycje'); await p.locator('#inv-items [data-f="price"]').first().fill('123,45');
    let [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-inv-pdf')]);
    let f = path.join(OUT, name + '-r.pdf'); await dl.saveAs(f);
    check(pdf(f).includes('sto dwadzieścia trzy złote 45/100') && pdf(f).includes('Zofia Żółkiewska'), `${name}: rachunek PDF`);
    await p.selectOption('#ledger-period', 'q4');
    [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-ledger-pdf')]);
    f = path.join(OUT, name + '-e.pdf'); await dl.saveAs(f);
    check(pdf(f).includes('Kwartał IV / 2026'), `${name}: ewidencja PDF`);
    await p.fill('#pit-etat', '50000');
    await p.locator('#q-chart').scrollIntoViewIfNeeded(); await p.waitForFunction(() => typeof window.Chart !== 'undefined', null, { timeout: 5000 });
    check(await p.evaluate(() => !!window.Chart.getChart(document.querySelector('#q-chart'))), `${name}: wykres wczytany przy przewinięciu`);
    check(norm(await p.locator('#pit-result').innerText()).includes('Podatek łączny'), `${name}: PIT-36`);
    await p.check('[data-verify="hair-beauty"]');
    check((await p.locator('#verify-result').innerText()).includes('Kasa fiskalna od pierwszej'), `${name}: weryfikator`);
    check((await p.locator('#kasa-result').innerText()).length > 20 && (await p.locator('#ksef-result').innerText()).includes('KSeF'), `${name}: kasa i KSeF`);
    await p.reload(); await p.waitForSelector('#quarter-cards article');
    check((await p.locator('#tx-body tr').count()) === 4, `${name}: dane zapisane po odświeżeniu`);
    check((await p.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth))) <= vp.viewport.width, `${name}: brak poziomego przewijania`);
    const small = await p.evaluate(() => [...document.querySelectorAll('a[href], button, input:not([type=checkbox]):not([type=radio]):not(.sr-only), select, summary')]
      .filter(e => !e.classList.contains('sr-only')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('table td a') && getComputedStyle(e).display !== 'inline'; })
      .filter(e => e.getBoundingClientRect().height < 43.5).map(e => (e.id || e.className || e.tagName).toString().slice(0, 40)));
    check(small.length === 0, `${name}: cele dotyku ≥ 44 px (${JSON.stringify(small.slice(0, 6))})`);
    const txt = await p.locator('body').innerText();
    check(!/579|48\s?579/.test(txt), `${name}: brak numeru telefonu na stronie głównej`);
    check((await p.locator('a[href="/kontakt.html"]').count()) >= 2 && txt.includes('Twoja reklama tutaj') && txt.includes('bez dodatkowych kosztów dla Ciebie'), `${name}: reklama, kontakt, informacja o linkach`);
    check((await p.evaluate(() => window.__csp)).length === 0 && p.ext.length === 0 && p.errs.length === 0, `${name}: brak błędów, naruszeń CSP i zewnętrznych żądań ${JSON.stringify([p.errs, p.ext])}`);
    await p.goto(BASE); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: path.join(OUT, name + '-top.png') });
    await p.screenshot({ path: path.join(OUT, name + '-full.png'), fullPage: true });
    // partner links with config
    const q = await open(b, '', vp);
    await q.route('**/assets/config.js', r => r.fulfill({ contentType: 'application/javascript', body: "window.DN_CONFIG={AFFILIATES:[{id:'fakturownia',text:'Przekraczasz limit? Program do faktur – Fakturownia',url:'https://fakturownia.pl/'},{id:'ifirma',text:'Księgowość online po założeniu firmy – ifirma',url:'https://www.ifirma.pl/'},{id:'x',text:'trzeci',url:'https://x.example/'}]};" }));
    await q.reload(); await q.waitForSelector('#quarter-cards article');
    const links = await q.locator('#partner-list a').evaluateAll(a => a.map(x => x.getAttribute('rel') + '|' + x.getAttribute('target')));
    check(links.length === 2 && links.every(l => l === 'sponsored noopener|_blank') && (await q.locator('#partner-box h3').innerText()) === 'Gdy przekroczysz limit' && (await q.locator('#partner-list').innerText()).includes('link partnerski / reklama'), `${name}: linki partnerskie (maks. 2, rel, etykieta)`);
    check(await q.evaluate(() => !!(document.querySelector('#alerts').compareDocumentPosition(document.querySelector('#partner-box')) & 4)), `${name}: linki pod wynikiem limitu`);
    const k = await open(b, 'kontakt.html', vp);
    const kt = await k.locator('body').innerText();
    check(kt.includes('Reklama i współpraca') && kt.includes('+48 579 139 744') && k.errs.length === 0, `${name}: kontakt.html`);
    await k.screenshot({ path: path.join(OUT, name + '-kontakt.png') });
    const n = await open(b, 'nie-ma.html', vp);
    check((await n.locator('h1').innerText()).includes('Nie ma takiej strony'), `${name}: strona 404`);
    for (const [u, re] of [['sitemap.xml', /^<\?xml/], ['robots.txt', /Sitemap: https:\/\/ewidencjasprzedazy\.pl\/sitemap\.xml/], ['llms.txt', /^# ewidencjasprzedazy\.pl/], ['.well-known/security.txt', /^Contact:/]]) { const r = await n.request.get(BASE + u); check(r.status() === 200 && re.test(await r.text()), `${name}: ${u}`); }
  }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
