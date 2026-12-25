#!/bin/bash
# Uso:  bash build.sh          prepara i due pacchetti in dist/
#       bash build.sh preload  rigenera soltanto src/preload.js
set -e; cd "$(dirname "$0")"
{ echo "// GENERATO da build.sh: modifica shim.js e preload.body.js"; sed '/^module.exports/d' src/shim.js; cat src/preload.body.js; } > src/preload.js
for p in page ui; do { echo "// GENERATO da build.sh: modifica shim.js, common.part.js e $p.part.js"; sed '/^module.exports/d' src/shim.js; cat src/browser/common.part.js "src/browser/$p.part.js"; } > "src/browser/$p.js"; done
[ "$1" = preload ] && exit 0
V=$(node -p "require('./package.json').version")
npx electron-builder --linux dir --x64 --arm64 --publish never
for r in "x86_64 SteamDeck-x86_64 linux-unpacked" "arm64 Retroid-ARM64 linux-arm64-unpacked"; do
  set -- $r
  T=$(mktemp -d); D="$T/Full-Luna"; mkdir "$D"
  cp -r "dist/$3" "$D/app-$1"
  mv "$D/app-$1/full-luna" "$D/app-$1/full-luna-bin"; cp avvio.sh "$D/app-$1/full-luna"; chmod +x "$D/app-$1/full-luna"
  cp dist-extra/* LICENSE LICENZE-TERZI.md "$D/"; cp build/icon.png "$D/full-luna.png"; cp -r grafica-steam "$D/"
  tar -C "$T" -czf "dist/Full-Luna-$V-$2.tar.gz" Full-Luna
done
ls -lh dist/*.tar.gz
