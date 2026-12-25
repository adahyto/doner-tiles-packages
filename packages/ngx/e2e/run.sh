#!/bin/sh
# Installs the built package from its packed file into a small application, builds it and tests it in three browsers:
#   sh packages/ngx/e2e/run.sh 21      (or 22; needs "npm run build" first and the browsers of Playwright)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=$(mktemp -d)
trap 'rm -rf "$app"' EXIT
cp -r "$here/app/." "$here/angular-$1/." "$app"
npm pack "$here/../dist" --silent --pack-destination "$app" >/dev/null
cd "$app"
npm ci --no-audit --no-fund
npm install --no-audit --no-fund --no-save ./ngx-doner-tiles-*.tgz
npm run build
npm test
