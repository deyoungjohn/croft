#!/usr/bin/env bash
# Batch deployment script for Croft /v1 packages on Gno.land mainnet (gnoland-1)
# or Onyx testnet (onyx-1).
#
# SAFETY: Deployed Gno packages are immutable. Pass --confirm-mainnet or
# --confirm-onyx to broadcast real transactions (otherwise runs in DRY RUN mode).
# NEVER deploy gno/thirdparty/evil/v1 (test-only hostile fixture).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RPC="${RPC:-https://rpc.onyx.testnets.gno.land:443}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
GNOKEY_HOME="${GNOKEY_HOME:-$HOME/.gnokey-croft}"
PRIMARY_KEY="${PRIMARY_KEY:-croft-deployer}"
THIRDPARTY_KEY="${THIRDPARTY_KEY:-croft-thirdparty}"
CONFIRM=false

if [[ "${1:-}" == "--confirm-mainnet" ]]; then
  RPC="${RPC_MAINNET:-https://rpc.gno.land:443}"
  CHAIN_ID="gnoland-1"
  CONFIRM=true
elif [[ "${1:-}" == "--mainnet" ]]; then
  RPC="${RPC_MAINNET:-https://rpc.gno.land:443}"
  CHAIN_ID="gnoland-1"
elif [[ "${1:-}" == "--confirm-onyx" ]]; then
  CONFIRM=true
fi

echo "=== Croft Batch Deploy Plan ($CHAIN_ID) ==="
echo "  Chain:          $CHAIN_ID"
echo "  RPC:            $RPC"
echo "  Primary key:    $PRIMARY_KEY (nym-croft001)"
echo "  3rd-party key:  $THIRDPARTY_KEY (nym-croft002)"
echo "  Mode:           $([[ "$CONFIRM" == "true" ]] && echo "LIVE BROADCAST" || echo "DRY RUN (pass --confirm-mainnet or --confirm-onyx to broadcast)")"
echo ""

PACKAGES=(
  "tier1|$PRIMARY_KEY|gno.land/p/nym-croft001/croftkit/v1|$ROOT_DIR/gno/p/croftkit/v1"
  "tier2|$PRIMARY_KEY|gno.land/r/nym-croft001/guestbook/v1|$ROOT_DIR/gno/r/guestbook/v1"
  "tier2|$PRIMARY_KEY|gno.land/r/nym-croft001/tipjar/v1|$ROOT_DIR/gno/r/tipjar/v1"
  "tier2|$PRIMARY_KEY|gno.land/r/nym-croft001/feed/v1|$ROOT_DIR/gno/r/feed/v1"
  "tier2|$PRIMARY_KEY|gno.land/r/nym-croft001/poll/v1|$ROOT_DIR/gno/r/poll/v1"
  "tier2|$PRIMARY_KEY|gno.land/r/nym-croft001/rsvp/v1|$ROOT_DIR/gno/r/rsvp/v1"
  "tier3|$PRIMARY_KEY|gno.land/r/nym-croft001/croft/v1|$ROOT_DIR/gno/r/croft/v1"
  "tier3|$PRIMARY_KEY|gno.land/r/nym-croft001/home/v1|$ROOT_DIR/gno/r/home/v1"
  "tier4|$THIRDPARTY_KEY|gno.land/r/nym-croft002/dice/v1|$ROOT_DIR/gno/thirdparty/dice/v1"
)

if [[ "$CONFIRM" != "true" ]]; then
  for item in "${PACKAGES[@]}"; do
    IFS='|' read -r tier key pkgpath pkgdir <<< "$item"
    echo "  [$tier] $key -> $pkgpath ($pkgdir)"
  done
  echo "  [post]  $THIRDPARTY_KEY -> gno.land/r/nym-croft002/dice/v1.Register()"
  echo ""
  echo "Dry run complete. Re-run with --confirm-mainnet (gnoland-1) or --confirm-onyx (onyx-1) when ready."
  exit 0
fi

wait_for_gpao() {
  local pkgpath="$1"
  echo "  Waiting for gpao activation of $pkgpath..."
  for i in $(seq 1 60); do
    if gnokey query vm/qfile -data "$pkgpath" -remote "$RPC" 2>&1 | grep -q "gnomod.toml"; then
      echo "  Activated: $pkgpath (poll #$i)"
      return 0
    fi
    sleep 3
  done
  echo "ERROR: $pkgpath not activated by gpao after 180s" >&2
  exit 1
}

deploy_pkg() {
  local key="$1" pkgpath="$2" pkgdir="$3"
  echo "=== Deploying $pkgpath (key: $key) ==="
  gnokey maketx addpkg \
    -pkgpath "$pkgpath" \
    -pkgdir "$pkgdir" \
    -gas-fee 1000000ugnot \
    -gas-wanted 300000000 \
    -max-deposit 100000000ugnot \
    -chainid "$CHAIN_ID" \
    -remote "$RPC" \
    -broadcast \
    --home "$GNOKEY_HOME" \
    "$key"
  wait_for_gpao "$pkgpath"
}

for item in "${PACKAGES[@]}"; do
  IFS='|' read -r _ key pkgpath pkgdir <<< "$item"
  deploy_pkg "$key" "$pkgpath" "$pkgdir"
done

echo "=== Registering third-party widget nym-croft002.roll ==="
gnokey maketx call \
  -pkgpath "gno.land/r/nym-croft002/dice/v1" \
  -func "Register" \
  -gas-fee 1000000ugnot \
  -gas-wanted 20000000 \
  -chainid "$CHAIN_ID" \
  -remote "$RPC" \
  -broadcast \
  --home "$GNOKEY_HOME" \
  "$THIRDPARTY_KEY"

echo "ALL PACKAGES DEPLOYED AND ACTIVATED ON $CHAIN_ID!"
