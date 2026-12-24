#!/bin/bash
set -euo pipefail
export LC_ALL=C
export TZ=America/Sao_Paulo

log_dir=/var/log/rpg-combat-manager
cutoff=$(date --date='2 days ago' +%F)

shopt -s nullglob
for file in "$log_dir"/error-????-??-??.log; do
  [[ -f "$file" && ! -L "$file" ]] || continue
  name=${file##*/}
  [[ "$name" =~ ^error-([0-9]{4}-[0-9]{2}-[0-9]{2})\.log$ ]] || continue
  if [[ "${BASH_REMATCH[1]}" < "$cutoff" ]]; then
    rm -- "$file"
  fi
done
