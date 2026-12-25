#!/bin/sh
# Builds a small application with ../field.ts and tests it in three browsers (needs the browsers of Playwright):
#   sh docs/angular-field/e2e/run.sh 21      (or 22)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=$(mktemp -d)
trap 'rm -rf "$app"' EXIT
cp -r "$here/app/." "$here/angular-$1/." "$app"
cp "$here/../field.ts" "$app/src"
cd "$app"
npm ci --no-audit --no-fund
npm run build
npm test
