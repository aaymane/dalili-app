#!/bin/bash
# Planche contact : planche.sh <sortie.png> <hauteur> <image> … (les images côte à côte, même hauteur)
set -eu
OUT="$1"; H="$2"; shift 2
ARGS=(); F=""; i=0
for f in "$@"; do ARGS+=(-i "$f"); F+="[$i]scale=-2:$H,setsar=1[v$i];"; i=$((i+1)); done
J=""; for ((k=0;k<i;k++)); do J+="[v$k]"; done
ffmpeg -loglevel error -y "${ARGS[@]}" -filter_complex "${F}${J}hstack=inputs=$i" -frames:v 1 "$OUT"
