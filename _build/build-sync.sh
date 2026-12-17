#!/bin/sh
# Gera ../sync.js (SDK do Firebase + lógica de sincronização). Precisa de node/npm e internet.
set -e
D=$(mktemp -d); cp sync-src.js "$D/"; cd "$D"
npm init -y >/dev/null; npm i firebase esbuild >/dev/null 2>&1
npx esbuild sync-src.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile="$OLDPWD/../sync.js"
