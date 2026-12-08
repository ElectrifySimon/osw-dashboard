#!/usr/bin/env bash
# Build, gate and stage the page: build/index.html -> gated/index.html -> index.html
set -euo pipefail
cd "$(dirname "$0")"

PASS="${OSW_PASS:-ofw}"

python3 scripts/build_data.py
python3 build.py

rm -rf gated
mkdir -p gated
cp build/index.html gated/index.html
rsync -a vendor gated/
rsync -a assets gated/

npx --yes staticrypt@3.5.4 gated/index.html \
  --password "$PASS" \
  --directory gated \
  --remember 0 \
  --short \
  --template gate-template.html \
  --template-title "Offshore wind" \
  --template-instructions "Capacity, technical potential and cost of offshore wind worldwide. Enter the passphrase to open the dashboard." \
  --template-button "Open dashboard" \
  --template-placeholder "Enter passphrase" \
  --template-remember "Remember this device" \
  --template-error "That passphrase is not right. Try again."

cp gated/index.html index.html

echo "--- published ---"
ls -lh index.html
