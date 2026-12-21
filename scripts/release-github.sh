#!/usr/bin/env bash
# Publie une release GitHub : scripts/release-github.sh <version> [fichier…]
# Fichiers : APK (Android), IPA (iOS SideStore/AltStore), AppImage (Linux), installateur .exe (Windows).
# Sans fichier indiqué : ceux de la version trouvés dans dist/ et dist/desktop/.
# Le jeton (Fine-grained « Contents: Read and write » ou Classic « repo ») est demandé sans être affiché ni enregistré.
set -euo pipefail
VERSION=${1:?version}
VERSION=${VERSION#v}
[[ $VERSION =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "Version invalide : $VERSION" >&2; exit 1; }
shift

REPO=Soupax/Pronote-UGA
API=https://api.github.com/repos/$REPO
UPLOAD_API=https://uploads.github.com/repos/$REPO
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
echo "Version $VERSION (GitHub : $REPO) :"
printf '  %s\n' "${NAMES[@]}"

read -rsp 'Jeton GitHub (Contents: Read and write / repo) : ' TOKEN; echo
# Le jeton passe par l'entrée standard de curl : il n'apparaît pas dans la liste des processus.
api() {
  printf 'header = "Authorization: Bearer %s"\nheader = "Accept: application/vnd.github+json"\nheader = "X-GitHub-Api-Version: 2022-11-28"\n' "$TOKEN" |
    curl -sS --fail-with-body -K - "$@"
}
api_status() {
  printf 'header = "Authorization: Bearer %s"\nheader = "Accept: application/vnd.github+json"\nheader = "X-GitHub-Api-Version: 2022-11-28"\n' "$TOKEN" |
    curl -sS -K - "$@"
}
upload() {
  printf 'header = "Authorization: Bearer %s"\nheader = "Accept: application/vnd.github+json"\nheader = "X-GitHub-Api-Version: 2022-11-28"\n' "$TOKEN" |
    curl -S --fail-with-body --progress-bar -K - "$@"
}

echo 'Vérification du jeton…'
api "$API" > /dev/null

ENTRIES=()
for i in "${!FILES[@]}"; do
  f=${FILES[$i]} name=${NAMES[$i]}
  ENTRIES+=("$name"$'\t'"$(sha256sum "$f" | cut -d' ' -f1)")
done

BODY=$(python3 - "$VERSION" "${ENTRIES[@]}" <<'PY'
import json, sys
version, entries = sys.argv[1], [e.split('\t') for e in sys.argv[2:]]
kind = lambda n: ('Android 7 et plus', 0) if n.endswith('.apk') else ('iOS (SideStore / AltStore)', 1) if n.endswith('.ipa') else ('Windows 10 et 11 (64 bits)', 2) if n.endswith('.exe') else ('Linux (64 bits)', 3)
entries.sort(key=lambda e: kind(e[0])[1])
lines = [f'Pronote UGA {version}.', '', '| Appareil | Fichier |', '|---|---|']
lines += [f'| {kind(n)[0]} | `{n}` |' for n, _ in entries]
lines += ['', 'Installation : voir le README. Sous Windows, SmartScreen avertit au premier lancement : « Informations complémentaires », puis « Exécuter quand même ».', '', 'SHA-256 :', '']
lines += [f'- `{n}` : `{sha}`' for n, sha in entries]
print(json.dumps({
    'tag_name': 'v' + version,
    'name': 'v' + version,
    'body': '\n'.join(lines),
}))
PY
)

EXISTING_FILE=$(mktemp)
trap 'rm -f "$EXISTING_FILE"' EXIT
HTTP_CODE=$(api_status -o "$EXISTING_FILE" -w '%{http_code}' "$API/releases/tags/v$VERSION")

if [ "$HTTP_CODE" = 200 ]; then
  echo "Mise à jour de la release v$VERSION existante…"
  RELEASE_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$EXISTING_FILE")
  api -X PATCH -H 'Content-Type: application/json' --data "$BODY" "$API/releases/$RELEASE_ID" > /dev/null
  # Supprime les anciens fichiers portant le même nom avant ré-envoi.
  for name in "${NAMES[@]}"; do
    ASSET_ID=$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(next((a["id"] for a in d.get("assets", []) if a["name"] == sys.argv[2]), ""))' "$EXISTING_FILE" "$name")
    if [ -n "$ASSET_ID" ]; then
      echo "Remplacement de $name…"
      api -X DELETE "$API/releases/assets/$ASSET_ID" > /dev/null
    fi
  done
elif [ "$HTTP_CODE" = 404 ]; then
  echo "Création de la release v$VERSION…"
  RELEASE_ID=$(api -X POST -H 'Content-Type: application/json' --data "$BODY" "$API/releases" |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')
else
  cat "$EXISTING_FILE" >&2
  echo "Erreur HTTP $HTTP_CODE lors de la vérification de la release." >&2
  exit 1
fi

for i in "${!FILES[@]}"; do
  f=${FILES[$i]} name=${NAMES[$i]}
  echo "Envoi de $name ($(du -h "$f" | cut -f1))…"
  upload -X POST \
    -H 'Content-Type: application/octet-stream' \
    --data-binary @"$f" \
    "$UPLOAD_API/releases/$RELEASE_ID/assets?name=$name" > /dev/null
done

echo "Publié : https://github.com/$REPO/releases/tag/v$VERSION"
