// Uruchamia lokalny serwer i wszystkie testy przeglądarkowe: npm test
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');
const root = path.join(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'dn-tests-'));
const port = '8797';
const server = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), root, port], { stdio: 'ignore' });
setTimeout(() => {
  let failed = 0;
  for (const t of ['calc.cjs', 'e2e.cjs', 'seo.cjs']) {
    console.log(`\n=== ${t} ===`);
    const r = spawnSync(process.execPath, [path.join(__dirname, t), out, `http://127.0.0.1:${port}/`], { stdio: 'inherit' });
    if (r.status !== 0) failed++;
  }
  server.kill();
  process.exit(failed ? 1 : 0);
}, 800);
