#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
mkdir -p "$d/dist" "$d/scripts/blood/dist"
cp -r dist/*.js dist/{lexicon,body} "$d/dist/"
cp scripts/blood/{cases,stress,memory,optimize,convert-reference,full-reference,full-transport,bridge,native,run,node,report,worker,verify}.mjs "$d/scripts/blood/"
if [[ "${1:-}" == --release || "${1:-}" == --mixed ]]; then
  cp scripts/blood/dist/{full-balanced.mjs,full-ranges.mjs,ranges-compact.wasm,balanced-compact.wasm,full-js.mjs} "$d/scripts/blood/dist/"
  if [[ -f scripts/blood/dist/previous-compact.wasm ]]; then
    cp scripts/blood/dist/previous-compact.wasm "$d/scripts/blood/dist/"
    sed 's|\./ranges-compact.wasm|./previous-compact.wasm|' scripts/blood/dist/full-ranges.mjs > "$d/scripts/blood/dist/full-previous.mjs"
  fi
  touch "$d/${1#--}"
elif [[ "${1:-}" == --walker ]]; then
  cp scripts/blood/dist/{full-walker.mjs,full-ranges.mjs,ranges-compact.wasm,full-compact.mjs,full-js.mjs,full-compact.wasm,walker-compact.wasm} "$d/scripts/blood/dist/"
  touch "$d/walker"
else
  cp scripts/blood/dist/{stand.wasm,mail.so,full-balanced.mjs,*-raw.wasm,*-z.wasm,*-Oz.wasm,*-O3.wasm,*-compact.wasm,*-js.mjs,*-blood.mjs,*-compact.mjs} "$d/scripts/blood/dist/"
fi
if [[ "${1:-}" == --compare ]]; then
  mkdir -p "$d/scripts/blood/dist/prev"
  cp scripts/blood/dist/prev/full-compact.wasm "$d/scripts/blood/dist/prev/"
  sed 's|\./full-compact.wasm|./prev/full-compact.wasm|' scripts/blood/dist/full-compact.mjs > "$d/scripts/blood/dist/full-previous.mjs"
fi
echo '{"name":"mail-body-structure","type":"module","sideEffects":false,"private":true}' > "$d/package.json"
cat > "$d/bench.sh" <<'SCRIPT'
set -euo pipefail
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
uname -srmo
nproc
lscpu |grep 'Model name' || true
node -v
npm install --no-fund --no-audit --loglevel=error node@24.21.0 wrangler@4.177.0 koffi@2.15.1 parse5@8.1.1 marked@18.4.1
export PATH="$PWD/node_modules/.bin:$PATH"
node -v
wrangler --version
cd scripts/blood
if [[ -f ../../walker || -f ../../release || -f ../../mixed ]]; then
  mode=walker
  if [[ -f ../../release ]]; then mode=release; fi
  if [[ -f ../../mixed ]]; then mode=mixed; fi
  node run.mjs 8 "$mode" 2>&1
  echo BEGINWALKER
  cat "dist/local-$mode.json"
  echo
  echo ENDWALKER
  exit 0
fi
node verify.mjs
node run.mjs 7 2>&1
node node.mjs 7
node report.mjs
echo BEGINCSV
cat dist/samples.csv
echo ENDCSV
node stress.mjs
if [[ -f dist/prev/full-compact.wasm ]]; then
  echo BEGINCOMPARISON
  node stress.mjs --compare
  echo ENDCOMPARISON
fi
node memory.mjs
echo BEGINOPTIMIZATION
node optimize.mjs
echo ENDOPTIMIZATION
SCRIPT
boat --no-update run --no-env --type default --timeout 1200 --push "$d" -- bash bench.sh
