#!/usr/bin/env bash
# Construit l'app pour ordinateur : scripts/build-desktop.sh [linux|windows|all]
# Résultat dans dist/desktop/ : AppImage pour Linux, installateur .exe pour Windows 10 et 11 (64 bits).
set -euo pipefail
cd "$(dirname "$0")/.."

case ${1:-all} in
  linux) TARGETS=(--linux) ;;
  windows) TARGETS=(--win) ;;
  all) TARGETS=(--linux --win) ;;
  *) echo "usage : $0 [linux|windows|all]" >&2; exit 1 ;;
esac

# Une seule version pour toutes les plateformes : celle d'app.json.
VERSION=$(node -p "require('./app.json').expo.version")
[ "$(node -p "require('./desktop/package.json').version")" = "$VERSION" ] ||
  { echo "desktop/package.json n'est pas en version $VERSION (app.json)." >&2; exit 1; }

[ -d node_modules ] || npm ci
[ -d desktop/node_modules ] || (cd desktop && npm ci)

echo "Vérification du code…"
npx tsc --noEmit -p .
(cd desktop && npm run --silent check)

echo "Export de la version web…"
# Toujours dans desktop/web : l'export par défaut (dist/) effacerait les APK.
npx expo export -p web --output-dir desktop/web --clear

if [[ " ${TARGETS[*]} " == *" --win "* && $(uname) == Linux ]]; then
  # Sous Linux, Wine sert à créer le désinstalleur Windows : préfixe à part (~/.wine n'est pas touché),
  # sans affichage ni installation de Mono ou Gecko.
  command -v wine > /dev/null || { echo 'Wine est nécessaire pour construire la version Windows.' >&2; exit 1; }
  export WINEPREFIX=${XDG_CACHE_HOME:-$HOME/.cache}/pronote-uga-build/wine
  if [ ! -f "$WINEPREFIX/system.reg" ]; then
    echo 'Préparation de Wine (une seule fois)…'
    mkdir -p "$WINEPREFIX"
    env -u DISPLAY -u WAYLAND_DISPLAY WINEDEBUG=-all WINEDLLOVERRIDES='mscoree,mshtml=' wineboot -i > /dev/null 2>&1
    wineserver -w
  fi
fi

echo "Construction de Pronote UGA $VERSION…"
# Seuls les résultats des plateformes construites sont remplacés.
for t in "${TARGETS[@]}"; do
  case $t in
    --linux) rm -rf dist/desktop/linux-unpacked dist/desktop/pronote-uga-"$VERSION"-linux-* ;;
    --win) rm -rf dist/desktop/win-unpacked dist/desktop/pronote-uga-"$VERSION"-windows-* ;;
  esac
done
(cd desktop && env -u DISPLAY -u WAYLAND_DISPLAY ./node_modules/.bin/electron-builder "${TARGETS[@]}" --x64 --publish never)

echo
cd dist/desktop
for f in pronote-uga-"$VERSION"-*; do
  [ -f "$f" ] || continue
  case $f in *.blockmap | *.sha256) continue ;; esac
  printf '%s  %s\n' "$(du -h "$f" | cut -f1)" "$f"
  sha256sum "$f" > "$f.sha256"
done
