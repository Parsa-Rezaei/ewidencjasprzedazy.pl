// Generator podstron, wspólnej stopki i sitemap.xml.
// Źródła treści: src/pages/<plik>.html – pierwsza linia to komentarz z metadanymi JSON:
//   <!--meta {"title": "...", "description": "...", "h1": "...", "type": "Article", ...} -->
// Wynik: <plik>.html w katalogu głównym (serwowanym przez Cloudflare Pages) + sitemap.xml.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = {
  url: 'https://ewidencjasprzedazy.pl',
  name: 'ewidencjasprzedazy.pl',
  updated: '2026-12-14',          // data ostatniej aktualizacji treści strony głównej (dateModified)
  legalState: '14.12.2026',       // „Stan prawny na”
  sister: { url: 'https://kalkulatorodprawy.pl/', label: 'Kalkulator odprawy – kalkulatorodprawy.pl' }
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtPl = iso => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types dn-loader; upgrade-insecure-requests";

const LOGO = '<svg aria-hidden="true" viewBox="0 0 32 32" class="h-7 w-7"><rect width="32" height="32" rx="7" fill="#0f766e"/><path d="M9 22V10h4.5a6 6 0 0 1 0 12zm3-3h1.4a3 3 0 0 0 0-6H12z" fill="#fff"/><path d="M20 22V10h2.6l3.4 6.6V10H28v12h-2.4L22 15.2V22z" fill="#fff" opacity=".85"/></svg>';

export function readPages() {
  const dir = join(root, 'src', 'pages');
  return readdirSync(dir).filter(f => f.endsWith('.html')).sort().map(file => {
    const raw = readFileSync(join(dir, file), 'utf8');
    const m = /^<!--meta\s+([\s\S]*?)-->\n/.exec(raw);
    if (!m) throw new Error(`${file}: brak komentarza <!--meta {...} -->`);
    return { file, meta: JSON.parse(m[1]), body: raw.slice(m[0].length) };
  });
}

// Wspólne elementy <head> (ikony, manifest, obraz OG).
export function headCommon() {
  return `<meta name="theme-color" content="#0f766e">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:image" content="${SITE.url}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Działalność nierejestrowana 2026 – limit 10 813,50 zł na kwartał. Kalkulator i ewidencja sprzedaży.">
<meta name="twitter:image" content="${SITE.url}/og-image.png">`;
}

// Lista poradników (do linków wewnętrznych i stopki).
export function guides() {
  return readPages().filter(p => p.meta.type === 'Article').map(p => ({ href: '/' + p.file.replace(/\.html$/, ''), label: p.meta.navLabel || p.meta.h1, lead: p.meta.lead || '' }));
}

export function footerHtml(withSupport = false) {
  const g = guides().map(x => `<li><a class="footer-link" href="${x.href}">${esc(x.label)}</a></li>`).join('\n          ');
  return `<footer class="border-t border-slate-200 bg-slate-50">
  <div class="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-700">
    <aside aria-labelledby="ad-title" class="mb-8 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p id="ad-title" class="text-base font-semibold text-slate-900">Twoja reklama tutaj</p>
        <p class="mt-1 text-slate-700">Biuro rachunkowe lub program do faktur? Dotrzyj do osób, które zaczynają sprzedawać.</p>
      </div>
      <a href="/kontakt" class="btn-secondary shrink-0">Napisz do nas</a>
    </aside>
    ${withSupport ? `<div id="support-footer" hidden class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p class="text-amber-900">Narzędzie jest bezpłatne i bez reklam w dokumentach. Jeśli Ci pomogło, możesz wesprzeć jego rozwój.</p>
      <a class="btn bg-amber-400 text-amber-950 hover:bg-amber-300" data-buycoffee target="_blank" rel="noopener">Postaw kawę – BuyCoffee (BLIK)</a>
    </div>` : ''}
    <div class="grid gap-8 md:grid-cols-3">
      <nav aria-label="Narzędzie i poradniki">
        <p class="font-semibold text-slate-900">Narzędzie i poradniki</p>
        <ul class="mt-2">
          <li><a class="footer-link" href="/">Kalkulator limitu i ewidencja sprzedaży</a></li>
          ${g}
          <li><a class="footer-link" href="/#faq">Najczęstsze pytania (FAQ)</a></li>
        </ul>
      </nav>
      <div>
        <p class="font-semibold text-slate-900">Źródła prawa</p>
        <ul class="mt-2">
          <li><a class="footer-link" href="https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20180000646" target="_blank" rel="noopener noreferrer">Ustawa – Prawo przedsiębiorców (art. 5)</a></li>
          <li><a class="footer-link" href="https://eli.gov.pl/eli/DU/2025/1242/ogl" target="_blank" rel="noopener noreferrer">Minimalne wynagrodzenie 2026 (Dz.U. 2025 poz. 1242)</a></li>
          <li><a class="footer-link" href="https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20040540535" target="_blank" rel="noopener noreferrer">Ustawa o podatku od towarów i usług</a></li>
          <li><a class="footer-link" href="https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU19910800350" target="_blank" rel="noopener noreferrer">Ustawa o podatku dochodowym od osób fizycznych</a></li>
          <li><a class="footer-link" href="https://www.biznes.gov.pl/pl/portal/00115" target="_blank" rel="noopener noreferrer">biznes.gov.pl – działalność nierejestrowana</a></li>
          <li><a class="footer-link" href="https://www.podatki.gov.pl/" target="_blank" rel="noopener noreferrer">podatki.gov.pl</a></li>
        </ul>
      </div>
      <div class="space-y-3">
        <p><strong class="text-slate-900">To nie jest porada prawna ani podatkowa.</strong> Serwis ma charakter informacyjny. Stan prawny na: ${SITE.legalState} r. W razie wątpliwości zapytaj Krajową Informację Skarbową lub doradcę podatkowego.</p>
        <p>Strona może zawierać linki partnerskie. Jeśli coś kupisz przez taki link, możemy otrzymać prowizję – bez dodatkowych kosztów dla Ciebie.</p>
        <ul>
          <li><a class="footer-link" href="/kontakt">O serwisie / Kontakt / Reklama</a></li>
          <li><a class="footer-link" href="/polityka-prywatnosci">Polityka prywatności i cookies</a></li>
          <li><a class="footer-link" href="${SITE.sister.url}" target="_blank" rel="noopener">${esc(SITE.sister.label)}</a></li>
        </ul>
      </div>
    </div>
    <p class="mt-8 text-slate-600">© 2026 ${SITE.name} · Ostatnia aktualizacja: <time datetime="${SITE.updated}">${fmtPl(SITE.updated)}</time></p>
  </div>
</footer>`;
}

function headerHtml() {
  return `<header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
  <div class="mx-auto flex max-w-5xl items-center gap-2 px-4">
    <a href="/" aria-label="${SITE.name} – strona główna" class="flex min-h-11 shrink-0 items-center gap-2 py-2 font-semibold text-slate-900">
      ${LOGO}
      <span class="hidden sm:inline">${SITE.name}</span>
    </a>
    <nav aria-label="Menu" class="flex min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-sm sm:justify-end">
      <a class="navlink" href="/#tx-form">Kalkulator limitu</a>
      <a class="navlink" href="/#dokumenty">Rachunek PDF</a>
      <a class="navlink" href="/#poradniki">Poradniki</a>
      <a class="navlink" href="/#faq">FAQ</a>
    </nav>
  </div>
</header>`;
}

function jsonLd(p) {
  const url = p.file === 'index.html' ? SITE.url + '/' : `${SITE.url}/${p.file.replace(/\.html$/, '')}`;
  const crumbs = [{ name: 'Strona główna', item: SITE.url + '/' }];
  if (p.meta.type === 'Article') crumbs.push({ name: 'Poradniki', item: SITE.url + '/#poradniki' });
  crumbs.push({ name: p.meta.h1, item: url });
  const graph = [{
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item }))
  }];
  const base = {
    '@id': url + '#main',
    url,
    name: p.meta.h1,
    headline: p.meta.h1,
    description: p.meta.description,
    inLanguage: 'pl-PL',
    datePublished: p.meta.datePublished,
    dateModified: p.meta.dateModified,
    isPartOf: { '@id': SITE.url + '/#website' },
    publisher: { '@id': SITE.url + '/#organization' }
  };
  if (p.meta.type === 'Article') graph.push({ '@type': 'Article', ...base, author: { '@id': SITE.url + '/#organization' }, image: SITE.url + '/og-image.png', mainEntityOfPage: url });
  else graph.push({ '@type': p.meta.pageType || 'WebPage', ...base });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2);
}

function render(p) {
  const url = `${SITE.url}/${p.file.replace(/\.html$/, '')}`;
  const m = p.meta;
  const noindex = m.noindex === true;
  const updated = m.dateModified ? `<p class="mt-3 text-sm text-slate-600">Ostatnia aktualizacja: <time datetime="${m.dateModified}">${fmtPl(m.dateModified)}</time>${m.legalState ? ` · Stan prawny na: ${m.legalState}` : ''}</p>` : '';
  const crumbs = noindex ? '' : `<nav aria-label="Ścieżka" class="text-sm text-slate-600"><ol class="flex flex-wrap gap-x-2"><li><a class="link-crumb" href="/">Strona główna</a> /</li>${m.type === 'Article' ? '<li><a class="link-crumb" href="/#poradniki">Poradniki</a> /</li>' : ''}<li aria-current="page">${esc(m.navLabel || m.h1)}</li></ol></nav>`;
  const related = m.type === 'Article' ? `
  <aside class="mt-12 rounded-xl border border-slate-200 p-5" aria-labelledby="related-title">
    <h2 id="related-title" class="text-lg font-semibold text-slate-900">Sprawdź też</h2>
    <ul class="mt-2">
      <li><a class="footer-link" href="/#tx-form">Kalkulator limitu 10 813,50 zł i ewidencja sprzedaży</a></li>
      ${guides().filter(g => g.href !== '/' + p.file.replace(/\.html$/, '')).map(g => `<li><a class="footer-link" href="${g.href}">${esc(g.label)}</a></li>`).join('\n      ')}
      <li><a class="footer-link" href="/#faq">Najczęstsze pytania (FAQ)</a></li>
    </ul>
  </aside>` : '';
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.title)}</title>
${m.description ? `<meta name="description" content="${esc(m.description)}">` : ''}
<meta name="robots" content="${noindex ? 'noindex' : 'index,follow'}">
${noindex ? '' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="${m.type === 'Article' ? 'article' : 'website'}">
<meta property="og:locale" content="pl_PL">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${esc(m.ogTitle || m.title)}">
<meta property="og:description" content="${esc(m.description)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(m.ogTitle || m.title)}">
<meta name="twitter:description" content="${esc(m.description)}">`}
${headCommon()}
<link rel="stylesheet" href="/assets/app.css">
${noindex ? '' : `<script type="application/ld+json">
${jsonLd(p)}
</script>`}
</head>
<body class="bg-white text-slate-800 antialiased">
<a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">Przejdź do treści</a>
${headerHtml()}
<main id="main" class="mx-auto max-w-3xl px-4 py-10 sm:py-14">
  ${crumbs}
  <article class="prose-page">
  <h1 class="mt-4 text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl">${esc(m.h1)}</h1>
  ${updated}
${p.body.trim()}
  </article>${related}
</main>
${footerHtml()}
</body>
</html>
`;
}

// JSON-LD strony głównej: WebSite, Organization, WebApplication i FAQPage zbudowane z widocznego FAQ.
export function homeJsonLd(indexHtml) {
  const strip = h => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const faq = [...indexHtml.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<span aria-hidden="true"[\s\S]*?<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g)]
    .map(m => ({ '@type': 'Question', name: strip(m[1]), acceptedAnswer: { '@type': 'Answer', text: strip(m[2]) } }));
  const graph = [
    { '@type': 'WebSite', '@id': SITE.url + '/#website', url: SITE.url + '/', name: SITE.name, inLanguage: 'pl-PL', publisher: { '@id': SITE.url + '/#organization' } },
    { '@type': 'Organization', '@id': SITE.url + '/#organization', name: SITE.name, url: SITE.url + '/', logo: SITE.url + '/icon-512.png' },
    {
      '@type': 'WebApplication', '@id': SITE.url + '/#app', url: SITE.url + '/',
      name: 'Kalkulator i Ewidencja Działalności Nierejestrowanej 2026',
      alternateName: 'Kalkulator limitu kwartalnego działalności nierejestrowanej 2026 + ewidencja sprzedaży PDF',
      applicationCategory: 'FinanceApplication', operatingSystem: 'Dowolny (przeglądarka internetowa)', browserRequirements: 'Wymaga JavaScript',
      inLanguage: 'pl', isAccessibleForFree: true, dateModified: SITE.updated,
      description: 'Bezpłatne narzędzie w przeglądarce: limit kwartalny działalności nierejestrowanej 2026 (10 813,50 zł przychodu należnego), uproszczona ewidencja sprzedaży, generator ewidencji i rachunku PDF, weryfikator kasy fiskalnej i VAT, limit KSeF 10 000 zł oraz symulacja PIT-36.',
      featureList: [
        'Limit kwartalny 10 813,50 zł (225% minimalnego wynagrodzenia 4806 zł) dla I–IV kwartału 2026',
        'Przychód należny i przychód otrzymany',
        'Termin 7 dni na wpis do CEIDG po przekroczeniu limitu',
        'Uproszczona ewidencja sprzedaży PDF z kwotą narastająco',
        'Rachunek PDF ze zwolnieniem z VAT (art. 113 ustawy o VAT)',
        'Weryfikator kasy fiskalnej i VAT od pierwszej złotówki',
        'Limit kasy fiskalnej 20 000 zł liczony proporcjonalnie',
        'Limit KSeF 10 000 zł miesięcznie do 31 grudnia 2026 r.',
        'Symulacja PIT-36 ze skalą podatkową 12% i 32%',
        'Kopia zapasowa JSON i eksport CSV'
      ],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
      publisher: { '@id': SITE.url + '/#organization' }
    },
    { '@type': 'FAQPage', '@id': SITE.url + '/#faq', mainEntity: faq }
  ];
  return `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n</script>`;
}

function replaceBetween(text, start, end, inner, problems, label) {
  const s = text.indexOf(start), e = text.indexOf(end);
  if (s < 0 || e < s) { problems.push(`index.html: brak znaczników ${label}`); return text; }
  return text.slice(0, s + start.length) + '\n' + inner + '\n' + text.slice(e);
}

export function buildPages({ check = false } = {}) {
  const problems = [];
  const pages = readPages();
  for (const p of pages) {
    const html = render(p);
    const target = join(root, p.file);
    if (check) {
      let cur = '';
      try { cur = readFileSync(target, 'utf8'); } catch (e) { /* brak pliku */ }
      if (cur !== html) problems.push(`${p.file} jest nieaktualny – uruchom npm run build`);
    } else writeFileSync(target, html);
  }

  // Strona główna: wspólna stopka, wspólne elementy <head> i JSON-LD (FAQPage z widocznego FAQ).
  const idxPath = join(root, 'index.html');
  const idx = readFileSync(idxPath, 'utf8');
  let next = replaceBetween(idx, '<!-- footer:start -->', '<!-- footer:end -->', footerHtml(true), problems, 'footer');
  next = replaceBetween(next, '<!-- head:start -->', '<!-- head:end -->', headCommon(), problems, 'head');
  next = replaceBetween(next, '<!-- jsonld:start -->', '<!-- jsonld:end -->', homeJsonLd(next), problems, 'jsonld');
  if (check) { if (next !== idx) problems.push('index.html: stopka, head lub JSON-LD nieaktualne – uruchom npm run build'); } else writeFileSync(idxPath, next);

  // sitemap.xml – wszystkie indeksowalne strony z rzeczywistą datą ostatniej zmiany treści.
  const urls = [{ loc: SITE.url + '/', lastmod: SITE.updated }]
    .concat(pages.filter(p => !p.meta.noindex).map(p => ({ loc: `${SITE.url}/${p.file.replace(/\.html$/, '')}`, lastmod: p.meta.dateModified })));
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
  const smPath = join(root, 'sitemap.xml');
  if (check) { if (readFileSync(smPath, 'utf8') !== sitemap) problems.push('sitemap.xml jest nieaktualny – uruchom npm run build'); } else writeFileSync(smPath, sitemap);
  return { problems, pages };
}
