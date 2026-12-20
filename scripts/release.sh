#!/usr/bin/env bash
# Publie une release GitLab : scripts/release.sh <version> [fichier…]
# Fichiers : APK (Android), IPA (iOS SideStore/AltStore), AppImage (Linux), installateur .exe (Windows).
# Sans fichier indiqué : ceux de la version trouvés dans dist/ et dist/desktop/.
# Le jeton (portée « api ») est demandé sans être affiché ni enregistré.
set -euo pipefail
VERSION=${1:?version}
shift
HOST=https://gitlab.iut-valence.fr
PROJECT=soupaa%2Fpronote-uga
API=$HOST/api/v4/projects/$PROJECT
cd "$(dirname "$0")/.."

FILES=("$@")
if [ ${#FILES[@]} -eq 0 ]; then
  for f in "dist/pronote-uga-$VERSION.apk" \
    "dist/pronote-uga-$VERSION.ipa" \
    "dist/desktop/pronote-uga-$VERSION-linux-x86_64.AppImage" \
    "dist/desktop/pronote-uga-$VERSION-windows-setup.exe"; do
    [ -f "$f" ] && FILES+=("$f")
  done
fi
[ ${#FILES[@]} -gt 0 ] || { echo "Aucun fichier à publier pour la version $VERSION." >&2; exit 1; }

# Nom publié : l'APK et l'IPA prennent le nom de la version ; les autres le gardent (il contient déjà la version).
NAMES=()
for f in "${FILES[@]}"; do
  [ -f "$f" ] || { echo "Fichier introuvable : $f" >&2; exit 1; }
  case $f in
    *.apk) NAMES+=("pronote-uga-$VERSION.apk") ;;
    *.ipa) NAMES+=("pronote-uga-$VERSION.ipa") ;;
    *.AppImage | *.exe)
      name=$(basename "$f")
      [[ $name == *"-$VERSION-"* ]] || { echo "$name n'est pas en version $VERSION." >&2; exit 1; }
      NAMES+=("$name") ;;
    *) echo "Type de fichier non prévu : $f" >&2; exit 1 ;;
  esac
done
echo "Version $VERSION :"
printf '  %s\n' "${NAMES[@]}"

read -rsp 'Jeton GitLab (portée api) : ' TOKEN; echo
# Le jeton passe par l'entrée standard de curl : il n'apparaît pas dans la liste des processus.
api() { printf 'header = "PRIVATE-TOKEN: %s"\n' "$TOKEN" | curl -sS --fail-with-body -K - "$@"; }
upload() { printf 'header = "PRIVATE-TOKEN: %s"\n' "$TOKEN" | curl -S --fail-with-body --progress-bar -K - "$@"; }

echo 'Vérification du jeton…'
api "$API" > /dev/null

ENTRIES=()
for i in "${!FILES[@]}"; do
  f=${FILES[$i]} name=${NAMES[$i]}
  url=$API/packages/generic/pronote-uga/$VERSION/$name
  echo "Envoi de $name ($(du -h "$f" | cut -f1))…"
  upload --upload-file "$f" "$url" > /dev/null
  ENTRIES+=("$name"$'\t'"$(sha256sum "$f" | cut -d' ' -f1)"$'\t'"$url")
done

BODY=$(python3 - "$VERSION" "${ENTRIES[@]}" <<'PY'
import json, sys
version, entries = sys.argv[1], [e.split('\t') for e in sys.argv[2:]]
kind = lambda n: ('Android 7 et plus', 0) if n.endswith('.apk') else ('iOS (SideStore / AltStore)', 1) if n.endswith('.ipa') else ('Windows 10 et 11 (64 bits)', 2) if n.endswith('.exe') else ('Linux (64 bits)', 3)
entries.sort(key=lambda e: kind(e[0])[1])
lines = [f'Pronote UGA {version}.', '', '| Appareil | Fichier |', '|---|---|']
lines += [f'| {kind(n)[0]} | `{n}` |' for n, _, _ in entries]
lines += ['', 'Installation : voir le README. Sous Windows, SmartScreen avertit au premier lancement : « Informations complémentaires », puis « Exécuter quand même ».', '', 'SHA-256 :', '']
lines += [f'- `{n}` : `{sha}`' for n, sha, _ in entries]
print(json.dumps({
    'tag_name': 'v' + version,
    'name': version,
    'description': '\n'.join(lines),
    'assets': {'links': [{'name': n, 'url': url, 'link_type': 'package', 'direct_asset_path': '/' + n} for n, _, url in entries]},
}))
PY
)
echo 'Création de la release…'
api -H 'Content-Type: application/json' --data "$BODY" "$API/releases" > /dev/null
echo "Publié : $HOST/soupaa/pronote-uga/-/releases/v$VERSION"
