// Packs every package, installs the files into an empty project the way a user would and imports them.
// Run after "npm run build".
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const project = mkdtempSync(path.join(tmpdir(), 'doner-packed-'));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
// ng-packagr makes a package of its own in dist
const packages = { 'doner-tiles-mcp': 'packages/mcp', 'ngx-doner-tiles': 'packages/ngx/dist' };

try {
  writeFileSync(path.join(project, 'package.json'), '{"private":true,"type":"module"}');
  const files = Object.values(packages).map((dir) => {
    const [{ filename, files: content }] = Object.values(JSON.parse(run('npm', ['pack', '--json', '--pack-destination', project], path.join(root, dir))));
    console.log(`${filename}: ${content.map((file) => file.path).join(', ')}`);
    return path.join(project, filename);
  });
  run('npm', ['install', '--no-audit', '--no-fund', ...files], project);
  for (const name of Object.keys(packages)) {
    const exported = run('node', ['--input-type=module', '-e', `console.log(Object.keys(await import('${name}')).join(', '))`], project);
    console.log(`${name} exports ${exported.trim()}`);
  }
} finally {
  rmSync(project, { recursive: true });
}
