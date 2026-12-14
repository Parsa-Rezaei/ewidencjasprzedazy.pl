// Testy obliczeń z ręcznie policzonymi wynikami (zasady 2026).
// Uruchomienie: node tests/serve.cjs . 8791 & node tests/calc.cjs <katalog_wyników> http://127.0.0.1:8791/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [OUT, BASE] = [process.argv[2], process.argv[3]];
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const norm = s => s.replace(/[\s  ]/g, ' ');
const pdfText = f => execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
const pdfPages = f => Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [f], { encoding: 'utf8' }))[1]);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, locale: 'pl-PL', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(BASE);
  await page.waitForSelector('#quarter-cards article');

  const q = i => page.locator('#quarter-cards article').nth(i).innerText().then(norm);
  async function add(date, amount, o = {}) {
    await page.fill('#tx-date', date);
    await page.fill('#tx-amount', amount);
    await page.selectOption('#tx-status', o.status || 'paid');
    if (o.doc) await page.selectOption('#tx-doc-type', o.doc);
    await page.selectOption('#tx-buyer-type', o.buyer || 'b2c');
    await page.fill('#tx-nip', o.nip || '');
    await page.fill('#tx-desc', o.desc || '');
    await page.fill('#tx-cost', o.cost || '');
    await page.click('#tx-submit');
  }
  const reset = async () => { await page.click('#btn-clear'); };

  // 1. Pusty kwartał: 0 zł, zostaje cały limit 10 813,50 zł.
  let t = await q(0);
  check(t.includes('0,00 zł') && t.includes('10 813,50 zł') && t.includes('W limicie'), 'pusty kwartał: 0,00 zł, pozostało 10 813,50 zł');
  check(!(await page.locator('#alerts').innerText()).trim(), 'pusty kwartał: brak alertów');

  // 2. Dokładnie limit: 5000 + 5813,50 = 10 813,50 zł → w limicie (limit „nie przekracza”).
  await add('2026-01-15', '5000');
  await add('2026-03-31', '5813,50');
  t = await q(0);
  check(t.includes('10 813,50 zł') && t.includes('Ostrzeżenie') && !t.includes('Przekroczony'), 'dokładnie 10 813,50 zł: ostrzeżenie (> 9500 zł), bez przekroczenia');
  check(!norm(await page.locator('#alerts').innerText()).includes('przekroczono limit'), 'dokładnie limit: brak czerwonego alertu');

  // 3. Jeden grosz ponad limit: przekroczenie z datą tej sprzedaży, termin CEIDG = data + 7 dni.
  await add('2026-03-31', '0,01');
  let a = norm(await page.locator('#alerts').innerText());
  check(a.includes('o 0,01 zł ponad limit') && a.includes('31.03.2026') && a.includes('07.04.2026'), '+0,01 zł: przekroczenie 31.03.2026, termin CEIDG 07.04.2026');

  // 4. Granice kwartałów: 31.03 → I kw., 1.04 → II kw.
  await add('2026-04-01', '100');
  check((await q(1)).includes('100,00 zł'), '1.04.2026 liczy się do II kwartału');

  // 5. Należne (nieopłacone) wlicza się do limitu, nie do PIT.
  await reset();
  await add('2026-05-10', '9600', { status: 'due' });
  t = await q(1);
  check(t.includes('9600,00 zł') && t.includes('Ostrzeżenie'), 'nieopłacone 9600 zł wlicza się do limitu II kw.');
  check(norm(await page.locator('#pit-result').innerText()).includes('Przychód otrzymany w 2026 r. 0,00 zł'), 'nieopłacone nie wchodzi do PIT');

  // 6. PIT-36: otrzymane 25 600 zł, koszty 770 zł → dochód 24 830 zł.
  //    Etat 50 000 zł: podstawa 74 830 → 12% − 3600 = 5379,60 → 5380 zł; etat sam: 2400 zł; dopłata 2980 zł.
  await reset();
  await add('2026-01-10', '10000', { cost: '770' });
  await add('2026-04-10', '10000');
  await add('2026-07-10', '5600');
  await page.fill('#pit-etat', '50000');
  let pit = norm(await page.locator('#pit-result').innerText());
  check(pit.includes('25 600,00 zł') && pit.includes('24 830,00 zł') && pit.includes('5380,00 zł') && pit.includes('2400,00 zł') && pit.includes('2980,00 zł'), 'PIT: 5380 zł łącznie, 2400 zł etat, 2980 zł dopłaty');
  //    Etat 120 000 zł: podstawa 144 830 → 10 800 + 32% × 24 830 = 18 745,60 → 18 746 zł; etat 10 800 zł; dopłata 7946 zł.
  await page.fill('#pit-etat', '120000');
  pit = norm(await page.locator('#pit-result').innerText());
  check(pit.includes('18 746,00 zł') && pit.includes('10 800,00 zł') && pit.includes('7946,00 zł'), 'PIT powyżej progu: 18 746 zł, 10 800 zł, dopłata 7946 zł');
  //    Tylko DN, dochód 24 830 zł < 30 000 zł → podatek 0 zł.
  await page.fill('#pit-etat', '');
  pit = norm(await page.locator('#pit-result').innerText());
  check(pit.includes('Podatek łączny wg skali 0,00 zł'), 'PIT: dochód poniżej kwoty wolnej → 0 zł');

  // 7. Kasa fiskalna: pierwsza sprzedaż B2C 10.01 → 356 dni → 20 000 × 356 / 365 = 19 506,85 zł.
  let k = norm(await page.locator('#kasa-result').innerText());
  check(k.includes('19 506,85 zł') && k.includes('356 dni'), 'kasa: limit proporcjonalny 19 506,85 zł');
  //    Pierwsza sprzedaż 1.04 → 275 dni → 15 068,49 zł; przekroczenie w sierpniu → kasa od 1.11.2026.
  await reset();
  await add('2026-04-01', '8000');
  await add('2026-07-01', '6000');
  await add('2026-08-20', '2000');
  k = norm(await page.locator('#kasa-result').innerText());
  check(k.includes('15 068,49 zł') && k.includes('20.08.2026') && k.includes('01.11.2026'), 'kasa: 15 068,49 zł, przekroczenie 20.08, kasa od 01.11.2026');

  // 8. KSeF: faktury B2B w maju dokładnie 10 000 zł → poza KSeF; +0,01 zł → obowiązek.
  await reset();
  await add('2026-05-04', '4000', { doc: 'faktura', buyer: 'b2b', nip: '1234563218' });
  await add('2026-05-20', '6000', { doc: 'faktura', buyer: 'b2b', nip: '1234563218' });
  check(norm(await page.locator('#ksef-result').innerText()).includes('Limit KSeF nieprzekroczony'), 'KSeF: 10 000,00 zł w maju → bez obowiązku');
  await add('2026-05-29', '0,01', { doc: 'faktura', buyer: 'b2b', nip: '1234563218' });
  check(norm(await page.locator('#ksef-result').innerText()).includes('29.05.2026'), 'KSeF: +0,01 zł → obowiązek od faktury z 29.05.2026');

  // 9. Walidacja formularza.
  await page.fill('#tx-amount', '');
  await page.click('#tx-submit');
  check((await page.locator('#tx-error').innerText()).includes('kwotę brutto'), 'walidacja: pusta kwota');
  await page.fill('#tx-amount', '-5');
  await page.click('#tx-submit');
  check((await page.locator('#tx-error').innerText()).includes('kwotę brutto'), 'walidacja: kwota ujemna');
  await page.fill('#tx-amount', '10'); await page.fill('#tx-nip', '1234567890');
  await page.click('#tx-submit');
  check((await page.locator('#tx-error').innerText()).includes('NIP'), 'walidacja: błędny NIP');
  await page.fill('#tx-nip', ''); await page.fill('#tx-date', '2025-12-31');
  await page.click('#tx-submit');
  check((await page.locator('#tx-error').innerText()).includes('2026'), 'walidacja: data spoza 2026');

  // 10. Kwota słownie i PDF rachunku.
  await reset();
  await page.fill('#s-name', 'Łucja Źdźbło-Gęś');
  await page.fill('#s-account', '61 1090 1014 0000 0712 1981 2874');
  await page.fill('#inv-buyer-name', 'Żaneta Ćwik');
  const longName = 'Korepetycje z matematyki i fizyki – przygotowanie do matury rozszerzonej, zajęcia indywidualne w domu ucznia, materiały ćwiczeniowe w cenie';
  await page.locator('#inv-items [data-f="name"]').first().fill(longName);
  await page.locator('#inv-items [data-f="qty"]').first().fill('10');
  await page.locator('#inv-items [data-f="price"]').first().fill('123,45');
  await page.click('#inv-add-item');
  await page.locator('#inv-items [data-f="name"]').nth(1).fill('Materiały');
  await page.locator('#inv-items [data-f="price"]').nth(1).fill('0,16');
  let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-inv-pdf')]);
  let f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f);
  let pt = pdfText(f);
  check(/^rachunek-\d+-2026\.pdf$/.test(dl.suggestedFilename()), 'rachunek: nazwa pliku ' + dl.suggestedFilename());
  check(pdfPages(f) === 1, 'rachunek: 1 strona');
  check(pt.includes('tysiąc dwieście trzydzieści cztery złote 66/100') && pt.includes('Łucja Źdźbło-Gęś') && pt.includes('Żaneta Ćwik'), 'rachunek: polskie litery i kwota słownie (1234,66 zł)');
  check(pt.includes('PL61 1090 1014 0000 0712 1981 2874') && pt.includes('art. 113 ust. 9'), 'rachunek: numer konta i podstawa zwolnienia z VAT');
  check(pt.includes('maturyrozszerzonej') === false && pt.includes('w cenie'), 'rachunek: długa nazwa zawinięta bez ucięcia');

  // 11. Ewidencja PDF: 60 pozycji → kilka stron, kolejne Lp., suma.
  await reset();
  await page.evaluate(() => {
    const tx = [];
    for (let i = 0; i < 60; i++) tx.push({ id: 't' + i, date: `2026-0${1 + (i % 3)}-${String(1 + (i % 28)).padStart(2, '0')}`, amount: 10000, paid: true, paidDate: '2026-01-01', docType: 'rachunek', docNo: `${i + 1}/2026`, buyerType: 'b2c', client: 'Klient Żółć ' + i, nip: '', desc: 'Usługa ąęśćźżłóń ' + i, cost: 0, created: i });
    const s = JSON.parse(localStorage.getItem('dn2026-ewidencja-v1'));
    s.transactions = tx;
    localStorage.setItem('dn2026-ewidencja-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('#quarter-cards article');
  await page.selectOption('#ledger-period', 'q1');
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-ledger-pdf')]);
  f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f);
  pt = pdfText(f);
  check(dl.suggestedFilename() === 'ewidencja-sprzedazy-Q1-2026.pdf', 'ewidencja: nazwa pliku');
  check(pdfPages(f) >= 2 && pt.includes('Strona 2 z'), 'ewidencja: 60 pozycji na ' + pdfPages(f) + ' stronach z numeracją');
  check(pt.includes('6000,00') && pt.includes('ąęśćźżłóń') && /\b60\b/.test(pt), 'ewidencja: suma 6000,00 zł, polskie litery, Lp. 60');
  for (const [key, file] of [['m2', 'ewidencja-sprzedazy-2026-02.pdf'], ['y', 'ewidencja-sprzedazy-2026.pdf']]) {
    await page.selectOption('#ledger-period', key);
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-ledger-pdf')]);
    f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f);
    check(dl.suggestedFilename() === file && pdfText(f).includes('Uproszczona Ewidencja Sprzedaży'), `ewidencja ${key}: ${file}`);
  }
  await page.selectOption('#ledger-period', 'q4');
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-ledger-pdf')]);
  f = path.join(OUT, 'empty-q4.pdf'); await dl.saveAs(f);
  check(pdfText(f).includes('Brak sprzedaży w tym okresie') && pdfText(f).includes('10 813,50'), 'ewidencja pustego kwartału: „Brak sprzedaży”, pozostało 10 813,50 zł');

  // 12. CSV i JSON.
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export-csv')]);
  f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f);
  const csv = fs.readFileSync(f, 'utf8');
  check(dl.suggestedFilename() === 'ewidencja-sprzedazy-2026.csv' && csv.charCodeAt(0) === 0xfeff && csv.split('\r\n').length === 61 && csv.includes('ąęśćźżłóń'), 'CSV: BOM, 60 wierszy + nagłówek, polskie litery');
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export-json')]);
  check(/^dn2026-kopia-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'JSON: nazwa pliku ' + dl.suggestedFilename());

  // 13. Klawiatura: Tab dochodzi do głównego przycisku, Enter przewija do formularza.
  await page.goto(BASE); await page.waitForSelector('#quarter-cards article');
  let found = false;
  for (let i = 0; i < 25 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn-lg'));
  }
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check(found && outline !== 'none', 'klawiatura: główny przycisk osiągalny Tabem, widoczny fokus');

  check(errors.length === 0, 'brak błędów konsoli: ' + JSON.stringify(errors));
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
