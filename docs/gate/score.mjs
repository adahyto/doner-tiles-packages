// Scores the pages: node score.mjs <out> <node_modules with playwright and axe-core> <styles of doner-tiles-ui>
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { checkHtml, loadManifest } from '../../packages/mcp/dist/index.js';

const [out, modules, styles] = process.argv.slice(2);
const require = createRequire(path.join(path.resolve(modules), 'x.js'));
const { chromium } = require('@playwright/test');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const tasks = JSON.parse(readFileSync(new URL('tasks.json', import.meta.url), 'utf8'));
const { manifest } = loadManifest(import.meta.dirname);
const browser = await chromium.launch();
const results = [];

for (const { id, expects } of tasks) {
  for (const variant of ['llms', 'check']) {
    const file = path.join(out, variant, id, 'page.html');
    if (!existsSync(file)) {
      results.push({ id, variant, errors: ['no page'] });
      continue;
    }
    const html = readFileSync(file, 'utf8');
    const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
    // the library from npm, nothing else from the network
    await page.route('**/*', (route) => {
      const { hostname, pathname } = new URL(route.request().url());
      if (hostname === 'page.test') return route.fulfill({ contentType: 'text/html', body: html });
      const css = path.join(styles, pathname.replace(/^\/styles\//, ''));
      if (hostname === 'ui.doner.cloud' && existsSync(css)) return route.fulfill({ contentType: 'text/css', body: readFileSync(css) });
      return route.abort();
    });
    await page.goto('http://page.test/');
    const styled = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dnr-accent') !== '');
    const missing = await page.evaluate((list) => list.filter((selector) => !document.querySelector(selector)), expects);
    // what is folded or in a closed window counts too
    await page.evaluate(() => {
      for (const details of document.querySelectorAll('details')) { details.removeAttribute('name'); details.open = true; }
    });
    await page.evaluate(axe);
    const run = () => page.evaluate(() => axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)));
    const violations = new Set(await run());
    if (await page.evaluate(() => { const d = document.querySelector('dialog:not([open])'); d?.showModal(); return !!d; })) for (const v of await run()) violations.add(v);
    await page.screenshot({ path: path.join(out, variant, id, 'page.png'), fullPage: true });
    await page.close();
    const found = checkHtml(html, manifest);
    results.push({
      id,
      variant,
      errors: [
        ...(styled ? [] : ['no styles']),
        ...found.filter((f) => f.level === 'error').map((f) => `check ${f.line}: ${f.message}`),
        ...missing.map((selector) => `missing ${selector}`),
        ...[...violations].map((v) => `axe ${v}`),
      ],
      warnings: found.filter((f) => f.level === 'warning').map((f) => f.message),
    });
  }
}
await browser.close();
console.log(JSON.stringify(results, null, 2));
