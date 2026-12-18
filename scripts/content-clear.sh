#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

pnpm dev:stop

rm -rf \
  .astro/data-store.json \
  .astro/data-store \
  node_modules/.astro/data-store.json \
  node_modules/.astro/data-store
