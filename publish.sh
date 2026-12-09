#!/usr/bin/env bash
# Build, gate and stage both pages: dashboard and long read.
set -euo pipefail
cd "$(dirname "$0")"

PASS="${OSW_PASS:-osw}"

python3 scripts/build_data.py
python3 build.py
python3 build_longread.py

rm -rf gated
mkdir -p gated
cp build/index.html gated/index.html
cp build/longread.html gated/longread.html
rsync -a vendor gated/
cp data/osw.json gated/data.json
rsync -a assets gated/
mkdir -p gated/data
cp data/land.svg gated/data/

gate () {
  local file="$1" blurb="$2"
  npx --yes staticrypt@3.5.4 "gated/$file" \
    --password "$PASS" \
    --directory gated \
    --remember 0 \
    --short \
    --template gate-template.html \
    --template-title "Offshore wind" \
    --template-instructions "$blurb" \
    --template-button "Open page" \
    --template-placeholder "Enter passphrase" \
    --template-remember "Remember this device" \
    --template-error "That passphrase is not right. Try again."
}

gate index.html "Capacity, technical potential and cost of offshore wind worldwide. Enter the passphrase to open the dashboard."
gate longread.html "What it takes to build 81 GW a year. Enter the passphrase to open the long read."

cp gated/index.html index.html
cp gated/longread.html longread.html

echo "--- published ---"
ls -lh index.html longread.html
