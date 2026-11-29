#!/usr/bin/env bash
# Seed clearly labelled team demo pages on local gnodev (default) or Onyx.
# Team wallet addresses are registered via AddTeamWallet so they are excluded
# from external retention metrics (see docs/METRICS.md).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RPC="${RPC:-127.0.0.1:26657}"
CHAIN_ID="${CHAIN_ID:-dev}"
GNOKEY_HOME="${GNOKEY_HOME:-$HOME/.gnokey-croft}"
ADMIN_KEY="${ADMIN_KEY:-croft-deployer}"
DEMO_KEY="${DEMO_KEY:-croft-thirdparty}"

echo "=== Seeding team demo pages on $CHAIN_ID ($RPC) ==="
DEMO_ADDR=$(gnokey list --home "$GNOKEY_HOME" | awk -v k="$DEMO_KEY" '$0 ~ k {for(i=1;i<=NF;i++) if($i=="addr:") print $(i+1)}')
if [[ -z "$DEMO_ADDR" ]]; then
  echo "ERROR: key '$DEMO_KEY' not found in $GNOKEY_HOME" >&2
  exit 1
fi

echo "=== 1. Marking $DEMO_KEY ($DEMO_ADDR) as team wallet (excluded from external metrics) ==="
gnokey maketx call \
  -pkgpath "gno.land/r/nym-croft001/croft/v0" \
  -func "AddTeamWallet" \
  -args "$DEMO_ADDR" \
  -gas-fee 1000000ugnot -gas-wanted 10000000 \
  -chainid "$CHAIN_ID" -remote "$RPC" -broadcast \
  --home "$GNOKEY_HOME" "$ADMIN_KEY"

echo "=== 2. Applying developer.croft from $ADMIN_KEY ==="
gnokey maketx call \
  -pkgpath "gno.land/r/nym-croft001/croft/v0" \
  -func "ApplyCroftfile" \
  -args "$(cat "$ROOT_DIR/agent/examples/developer.croft")" \
  -gas-fee 1000000ugnot -gas-wanted 25000000 \
  -chainid "$CHAIN_ID" -remote "$RPC" -broadcast \
  --home "$GNOKEY_HOME" "$ADMIN_KEY"

echo "=== 3. Applying community_dice.croft from $DEMO_KEY ==="
gnokey maketx call \
  -pkgpath "gno.land/r/nym-croft001/croft/v0" \
  -func "ApplyCroftfile" \
  -args "$(cat "$ROOT_DIR/agent/examples/community_dice.croft")" \
  -gas-fee 1000000ugnot -gas-wanted 25000000 \
  -chainid "$CHAIN_ID" -remote "$RPC" -broadcast \
  --home "$GNOKEY_HOME" "$DEMO_KEY"

echo "Seeding complete!"
