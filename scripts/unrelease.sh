#!/usr/bin/env bash
# Supprime une release GitLab et son APK : scripts/unrelease.sh <version>
set -euo pipefail
VERSION=${1:?version}
API=https://gitlab.iut-valence.fr/api/v4/projects/soupaa%2Fpronote-uga
read -rsp 'Jeton GitLab (portée api) : ' TOKEN; echo
api() { printf 'header = "PRIVATE-TOKEN: %s"\n' "$TOKEN" | curl -sS -K - "$@"; }
[ "$(api -o /dev/null -w '%{http_code}' "$API")" = 200 ] || { echo 'Jeton refusé.' >&2; exit 1; }

# 404 : déjà supprimée, par exemple avec son tag.
echo "Release v$VERSION : HTTP $(api -o /dev/null -w '%{http_code}' -X DELETE "$API/releases/v$VERSION")"
IDS=$(api "$API/packages?package_type=generic&package_name=pronote-uga&per_page=100" |
  VERSION=$VERSION python3 -c 'import json,os,sys; [print(p["id"]) for p in json.load(sys.stdin) if p["name"] == "pronote-uga" and p["version"] == os.environ["VERSION"]]')
[ -n "$IDS" ] || echo 'APK : aucun paquet trouvé'
for id in $IDS; do
  echo "APK (paquet $id) : HTTP $(api -o /dev/null -w '%{http_code}' -X DELETE "$API/packages/$id")"
done
echo 'HTTP 200 ou 204 : supprimé. 404 : déjà absent.'
