#!/bin/bash
# Relance l'app dans le simulateur et attend que le bundle soit chargé (45 s au plus). LOG = journal de Metro.
borne() { perl -e 'alarm shift; exec @ARGV' "$@"; }
avant=$(grep -c "iOS Bundled" "${LOG:?}")
borne 8 xcrun simctl terminate booted study.dalili.app
borne 25 xcrun simctl launch booted study.dalili.app >/dev/null
for _ in $(seq 1 40); do [ "$(grep -c 'iOS Bundled' "$LOG")" -gt "$avant" ] && break; sleep 0.5; done
sleep "${APRES:-4}"; grep "iOS Bundled" "$LOG" | tail -1
