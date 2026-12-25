// checks what ng-packagr made: run "npm run build" first
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import manifest from 'doner-tiles-ui/manifest.json' with { type: 'json' };
import { DNR_HOVERS, DNR_TONES } from '../dist/fesm2022/ngx-doner-tiles.mjs';

const dist = JSON.parse(readFileSync(new URL('../dist/package.json', import.meta.url), 'utf8'));
const values = (name) => manifest.attributes.find((attribute) => attribute.name === name).values;

test('tones, hovers and themes are those of the library', () => {
  assert.deepEqual([...DNR_TONES], values('data-dnr-tone'));
  assert.deepEqual([...DNR_HOVERS], values('data-dnr-hover'));
  const source = readFileSync(new URL('../src/values.ts', import.meta.url), 'utf8').split('DnrThemeName')[1];
  assert.deepEqual([...source.matchAll(/\| '([\w-]+)'/g)].map((match) => match[1]).sort(), values('data-dnr-theme').toSorted());
});

test('Angular and the styles are peers, so an application has one copy of each', () => {
  assert.deepEqual(Object.keys(dist.dependencies), ['tslib']);
  assert.deepEqual(Object.keys(dist.peerDependencies).sort(), ['@angular/core', '@angular/forms', 'doner-tiles-ui']);
});
