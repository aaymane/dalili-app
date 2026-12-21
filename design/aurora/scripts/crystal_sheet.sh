#!/bin/bash
# Planche du logo de cristal : crystal_sheet.sh <dossier des 24 PNG> <sortie.webp>. Ordre : gauche → droite, haut → bas.
set -eu
T=$(mktemp -d)/planche.png
ffmpeg -loglevel error -y -framerate 1 -i "$1/logo_%02d.png" -vf "tile=6x4" -frames:v 1 -pix_fmt rgba "$T"
cwebp -quiet -q 80 -alpha_q 90 "$T" -o "$2"; ls -la "$2"
