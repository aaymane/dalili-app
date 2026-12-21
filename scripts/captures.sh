#!/bin/bash
# Captures d'écran du simulateur, une route par ligne : captures.sh <dossier> <nom>=<lien> …
# Exemple : scripts/captures.sh .captures/apres accueil=/ parcours=/parcours
# Chaque commande simctl est bornée dans le temps : une app bloquée ne bloque pas le script.
set -u
OUT="$1"; shift
WAIT="${WAIT:-4}"
mkdir -p "$OUT"
borne() { perl -e 'alarm shift; exec @ARGV' "$@"; }
for paire in "$@"; do
  nom="${paire%%=*}"; lien="${paire#*=}"
  borne 10 xcrun simctl openurl booted "dalili://${lien#/}" || echo "ÉCHEC lien $nom"
  sleep "$WAIT"
  borne 10 xcrun simctl io booted screenshot --type=png "$OUT/$nom.png" >/dev/null 2>&1 && sips -Z 1100 "$OUT/$nom.png" >/dev/null && echo "ok $nom" || echo "ÉCHEC capture $nom"
done
