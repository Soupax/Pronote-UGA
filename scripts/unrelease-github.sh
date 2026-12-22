#!/usr/bin/env bash
# Supprime des releases GitHub et leurs fichiers (APK, IPA, AppImage, .exe) :
#   scripts/unrelease-github.sh <version>…    les versions indiquées
#   scripts/unrelease-github.sh --anciennes   toutes, sauf la version actuelle (celle d'app.json)
# Les tags git restent : ils ne prennent pas de place.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=Soupax/Pronote-UGA
API=https://api.github.com/repos/$REPO
CURRENT=$(python3 -c 'import json; print(json.load(open("app.json"))["expo"]["version"])')

[ $# -gt 0 ] || { echo "usage : $0 <version>… | --anciennes" >&2; exit 1; }
if [ "$1" != --anciennes ]; then
  VERSIONS=$(printf '%s\n' "${@#v}")
  for v in $VERSIONS; do
    [[ $v =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "Version invalide : $v" >&2; exit 1; }
  done
fi

read -rsp 'Jeton GitHub (Contents: Read and write / repo) : ' TOKEN; echo
# Le jeton passe par l'entrée standard de curl : il n'apparaît pas dans la liste des processus.
api() {
  printf 'header = "Authorization: Bearer %s"\nheader = "Accept: application/vnd.github+json"\nheader = "X-GitHub-Api-Version: 2022-11-28"\n' "$TOKEN" |
    curl -sS -K - "$@"
}
[ "$(api -o /dev/null -w '%{http_code}' "$API")" = 200 ] || { echo 'Jeton refusé.' >&2; exit 1; }

if [ "$1" = --anciennes ]; then
  VERSIONS=$(api "$API/releases?per_page=100" |
    python3 -c 'import json,sys; [print(r["tag_name"].removeprefix("v")) for r in json.load(sys.stdin) if not r.get("draft")]' |
    grep -vxF -e "$CURRENT" -e '' | sort -uV || true)
  [ -n "$VERSIONS" ] || { echo "Rien à supprimer (version gardée : $CURRENT)."; exit 0; }
  echo "Version gardée : $CURRENT"
  echo "À supprimer :" $VERSIONS
  read -rp 'Confirmer ? [o/N] ' OK
  [[ $OK == [oO]* ]] || { echo 'Annulé.'; exit 1; }
fi

for v in $VERSIONS; do
  # 404 : déjà supprimée, par exemple avec son tag.
  ID=$(api "$API/releases/tags/v$v" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("id", ""))' 2>/dev/null || true)
  if [ -z "$ID" ]; then
    echo "Release v$v : absente (404)"
    continue
  fi
  echo "Release v$v (id $ID) : HTTP $(api -o /dev/null -w '%{http_code}' -X DELETE "$API/releases/$ID")"
done
echo 'HTTP 204 : supprimé. Les tags git sont conservés.'
