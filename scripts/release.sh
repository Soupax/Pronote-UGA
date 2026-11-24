#!/usr/bin/env bash
# Publie une release GitLab avec l'APK : scripts/release.sh <version> <fichier.apk>
# Le jeton (portée « api ») est demandé sans être affiché ni enregistré.
set -euo pipefail
VERSION=${1:?version}
APK=${2:?fichier APK}
HOST=https://gitlab.iut-valence.fr
PROJECT=soupaa%2Fpronote-uga
API=$HOST/api/v4/projects/$PROJECT
NAME=pronote-uga-$VERSION.apk
PKG=$API/packages/generic/pronote-uga/$VERSION/$NAME
[ -f "$APK" ] || { echo "APK introuvable : $APK" >&2; exit 1; }

read -rsp 'Jeton GitLab (portée api) : ' TOKEN; echo
# Le jeton passe par l'entrée standard de curl : il n'apparaît pas dans la liste des processus.
api() { printf 'header = "PRIVATE-TOKEN: %s"\n' "$TOKEN" | curl -sS --fail-with-body -K - "$@"; }

echo 'Vérification du jeton…'
api "$API" > /dev/null
echo "Envoi de l'APK…"
api --upload-file "$APK" "$PKG" > /dev/null

SHA=$(sha256sum "$APK" | cut -d' ' -f1)
BODY=$(VERSION=$VERSION PKG=$PKG NAME=$NAME SHA=$SHA python3 - <<'PY'
import json, os
e = os.environ
print(json.dumps({
    'tag_name': 'v' + e['VERSION'],
    'name': e['VERSION'],
    'description': f"Pronote UGA {e['VERSION']} pour Android 7 et plus.\n\nTélécharger `{e['NAME']}` ci-dessous, puis l'ouvrir sur le téléphone.\n\nSHA-256 : `{e['SHA']}`",
    'assets': {'links': [{'name': e['NAME'], 'url': e['PKG'], 'link_type': 'package', 'direct_asset_path': '/' + e['NAME']}]},
}))
PY
)
echo 'Création de la release…'
api -H 'Content-Type: application/json' --data "$BODY" "$API/releases" > /dev/null
echo "Publié : $HOST/soupaa/pronote-uga/-/releases/v$VERSION"
