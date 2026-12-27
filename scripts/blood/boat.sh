#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
mkdir -p "$d/dist" "$d/scripts/blood/dist"
cp -r dist/*.js dist/{lexicon,body} "$d/dist/"
cp scripts/blood/{cases,stress,convert-reference,full-reference,full-transport,bridge,native,run,node,report,worker,verify}.mjs "$d/scripts/blood/"
cp scripts/blood/dist/{stand.wasm,mail.so,*-Oz.wasm,*-compact.wasm,*-js.mjs,*-blood.mjs,*-compact.mjs} "$d/scripts/blood/dist/"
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
node verify.mjs
node run.mjs 7 > /tmp/boat-wrangler.log 2>&1 || { tail -30 /tmp/boat-wrangler.log; exit 1; }
node node.mjs 7
node report.mjs
echo BEGINCSV
cat dist/samples.csv
echo ENDCSV
node stress.mjs
SCRIPT
boat --no-update run --no-env --type default --timeout 1200 --push "$d" -- bash bench.sh
