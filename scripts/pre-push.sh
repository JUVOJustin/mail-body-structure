#!/bin/sh
set -eu

head=$(git rev-parse HEAD)
base=
while read -r local_ref tip remote_ref previous; do
  case "$local_ref" in
    "(delete)") continue ;;
  esac
  if [ "$tip" != "$head" ] || ! git merge-base --is-ancestor "$previous" "$tip" 2>/dev/null; then
    base=full
  elif [ -z "$base" ] || [ "$base" = "$previous" ]; then
    base=$previous
  else
    base=full
  fi
done

pnpm run check
case "$base" in
  ""|full) exec pnpm test ;;
  *) exec pnpm run test:changed "$base" ;;
esac
