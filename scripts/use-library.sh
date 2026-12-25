#!/bin/sh
# Puts another version of doner-tiles-ui in node_modules, also one outside of the range in package.json:
#   sh scripts/use-library.sh latest
# "npm ci" brings the usual one back.
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack "doner-tiles-ui@$1" --silent --pack-destination "$tmp" >/dev/null
rm -rf node_modules/doner-tiles-ui
mkdir -p node_modules/doner-tiles-ui
tar -xzf "$tmp"/doner-tiles-ui-*.tgz -C node_modules/doner-tiles-ui --strip-components=1
echo "doner-tiles-ui $(node -p 'require("./node_modules/doner-tiles-ui/package.json").version')"
