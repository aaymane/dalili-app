#!/bin/bash
# Filme le simulateur : film.sh <sortie.mp4> <secondes> [commande à lancer pendant la prise…]
OUT="$1"; S="$2"; shift 2
# Un processus en arrière-plan ignore SIGINT par défaut : on le rétablit, sinon simctl ne ferme pas le fichier.
perl -e '$SIG{INT}="DEFAULT"; exec @ARGV' xcrun simctl io booted recordVideo --codec=h264 --force "$OUT" >/dev/null 2>&1 & P=$!
sleep 1.5; [ $# -gt 0 ] && "$@"
sleep "$S"; kill -INT $P
# Un seul signal, puis on laisse 30 s pour écrire la fin du fichier.
for _ in $(seq 1 60); do kill -0 $P 2>/dev/null || break; sleep 0.5; done
kill -TERM $P 2>/dev/null; wait $P 2>/dev/null
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
