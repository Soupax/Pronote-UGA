#!/usr/bin/env bash
# Supprime des releases GitLab et leurs fichiers (APK, AppImage, .exe) :
#   scripts/unrelease.sh <version>…    les versions indiquées
#   scripts/unrelease.sh --anciennes   toutes, sauf la version actuelle (celle d'app.json)
# Les tags git restent : ils ne prennent pas de place.
set -euo pipefail
cd "$(dirname "$0")/.."
API=https://gitlab.iut-valence.fr/api/v4/projects/soupaa%2Fpronote-uga
CURRENT=$(python3 -c 'import json; print(json.load(open("app.json"))["expo"]["version"])')

[ $# -gt 0 ] || { echo "usage : $0 <version>… | --anciennes" >&2; exit 1; }
if [ "$1" != --anciennes ]; then
  VERSIONS=$(printf '%s\n' "${@#v}")
  for v in $VERSIONS; do
    [[ $v =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "Version invalide : $v" >&2; exit 1; }
  done
fi

read -rsp 'Jeton GitLab (portée api) : ' TOKEN; echo
api() { printf 'header = "PRIVATE-TOKEN: %s"\n' "$TOKEN" | curl -sS -K - "$@"; }
[ "$(api -o /dev/null -w '%{http_code}' "$API")" = 200 ] || { echo 'Jeton refusé.' >&2; exit 1; }

# Une ligne « id version » par paquet de fichiers publié.
PACKAGES=$(api "$API/packages?package_type=generic&package_name=pronote-uga&per_page=100" |
  python3 -c 'import json,sys; [print(p["id"], p["version"]) for p in json.load(sys.stdin) if p["name"] == "pronote-uga"]')

if [ "$1" = --anciennes ]; then
  RELEASES=$(api "$API/releases?per_page=100" |
    python3 -c 'import json,sys; [print(r["tag_name"].removeprefix("v")) for r in json.load(sys.stdin)]')
  VERSIONS=$({ echo "$RELEASES"; echo "$PACKAGES" | cut -s -d' ' -f2; } | grep -vxF -e "$CURRENT" -e '' | sort -uV || true)
  [ -n "$VERSIONS" ] || { echo "Rien à supprimer (version gardée : $CURRENT)."; exit 0; }
  echo "Version gardée : $CURRENT"
  echo "À supprimer :" $VERSIONS
  read -rp 'Confirmer ? [o/N] ' OK
  [[ $OK == [oO]* ]] || { echo 'Annulé.'; exit 1; }
fi

for v in $VERSIONS; do
  # 404 : déjà supprimée, par exemple avec son tag.
  echo "Release v$v : HTTP $(api -o /dev/null -w '%{http_code}' -X DELETE "$API/releases/v$v")"
  IDS=$(echo "$PACKAGES" | awk -v v="$v" '$2 == v { print $1 }')
  [ -n "$IDS" ] || echo "Fichiers $v : aucun paquet trouvé"
  for id in $IDS; do
    echo "Fichiers $v (paquet $id) : HTTP $(api -o /dev/null -w '%{http_code}' -X DELETE "$API/packages/$id")"
  done
done
echo 'HTTP 200 ou 204 : supprimé. 404 : déjà absent.'
