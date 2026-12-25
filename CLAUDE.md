# doner-tiles-packages

Packages built on doner-tiles-ui (https://github.com/adahyto/doner_tiles_ui). This repository is public: no private data, server addresses
or keys in it, commits with a noreply address. Code, comments and README are in English.

## Where things are

- `packages/mcp` – `doner-tiles-mcp`: reads `manifest.json` of the library and checks HTML. `src/check.ts` rules, `src/dom.ts` names and
  selectors, `src/cli.ts` the command. Plain `tsc`, Vitest; the tests of the command run `dist/`.
- `packages/ngx` – `ngx-doner-tiles`: Angular, built by ng-packagr into `dist/`, which is the package that gets published.
  `forms/` is a second entry (`ngx-doner-tiles/forms`), so `@angular/forms` stays optional. `e2e/run.sh 21|22` installs the packed package into
  `e2e/app` and tests it in three browsers (Playwright image of the version in `e2e/angular-*/package.json`).
- `scripts/check-packed.mjs` – installs the packed files into an empty project. `scripts/use-library.sh` – tests with another doner-tiles-ui.
- `docs/gate` – why there is no MCP server: assistants with `llms.txt` alone made no more mistakes. `run.sh` starts 20 paid runs of Claude.

## Commands

```sh
npm ci && npm run build && npm test && npm run check:packed
```

The tests check what was built, so build first. Node 22 or 24.

## Rules

- What the library has (classes, tones, themes, rules) comes from its `manifest.json`, or a test compares it. No copies written by hand.
- `mcp`: an error is something certainly wrong; what may be right with the rest of the page or a script is a warning. A false error is a bug.
- The library stays CSS only; what needs JavaScript or a framework lives here.
- `ngx`: build with the lowest Angular it supports (21.2). An application needs an Angular at least as new as the one the library was built with.
- `ngx`: Angular and doner-tiles-ui are peer dependencies. A directive only where it adds a type, an ARIA state or ids; a plain class otherwise.
- `ngx`: the state of a control comes in two ways: events (reactive forms, `ngModel`) and signals (Signal Forms, whose `NgControl` has no `events`).
  Do not read a control before the inputs of the template are set (constructor, `ngDoCheck` of a parent): Signal Forms throw NG0950.
- Every package has its own version of TypeScript: Angular 21 takes only 5.9. Do not lift it to the root.
- `"private": true` stays until the first release of a package, so nothing gets published by mistake.
