#!/usr/bin/env bash
# Zero-setup local gnodev demo seeder for Croft.
# Uses gnodev's built-in pre-funded _default test account in a temporary keystore
# to populate all 5 page types (Community, Event, Project, Campaign, Portfolio)
# after every local gnodev restart.
set -euo pipefail

RPC="${RPC:-127.0.0.1:26657}"
CHAIN_ID="${CHAIN_ID:-dev}"
TMP_HOME="$(mktemp -d)"
trap 'rm -rf "$TMP_HOME"' EXIT

# gnodev local built-in test mnemonic (g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5)
DEFAULT_MNEMONIC="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"

echo "=== 1. Loading gnodev default test account into temp keystore ==="
printf "%s\n\n\n" "$DEFAULT_MNEMONIC" | gnokey add devseed --recover --home "$TMP_HOME" --insecure-password-stdin >/dev/null
DEV_ADDR=$(gnokey list --home "$TMP_HOME" | awk '/devseed/{for(i=1;i<=NF;i++) if($i=="addr:") print $(i+1)}')
DEV_H="${DEV_ADDR:0:10}"
echo "Seeding with $DEV_ADDR (handle prefix: $DEV_H)"

call_tx() {
  printf "\n" | gnokey maketx call \
    -gas-fee 1000000ugnot -gas-wanted 120000000 \
    -chainid "$CHAIN_ID" -remote "$RPC" -broadcast \
    --home "$TMP_HOME" --insecure-password-stdin \
    "$@" devseed >/dev/null
}

echo "=== 2. Setting profile & creating all 5 page types ==="
call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "SetProfile" \
  -args "Ada Lovelace" -args "jenny"

call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" \
  -args "community" -args "builders-guild" -args "Builders Guild Hub" -args "" -args ""

call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" \
  -args "event" -args "luna-lights" -args "Luna Lights Fest" -args "" -args ""

call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" \
  -args "project:technical" -args "atlas-sync" -args "Atlas Sync — Technical Project" -args "" -args ""

call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" \
  -args "campaign" -args "small-acts" -args "Small Acts, Immense Change" -args "" -args ""

call_tx -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" \
  -args "portfolio" -args "ada" -args "Ada — Product Designer & Gno Builder" -args "jenny" -args ""

echo "=== 3. Populating live poll, RSVP, and community feed ==="
call_tx -pkgpath "gno.land/r/nym-croft001/feed/v0" -func "SetCommunityMode" \
  -args "$DEV_H/builders-guild" -args "true" -args "false"

call_tx -pkgpath "gno.land/r/nym-croft001/feed/v0" -func "PostPage" \
  -args "$DEV_H/builders-guild" -args "Welcome to Builders Guild on Croft! Drop a reply or vote in the poll below."

call_tx -pkgpath "gno.land/r/nym-croft001/poll/v0" -func "Create" \
  -args "$DEV_H/builders-guild" -args "Which widget should we ship next?" -args "Badges ; Bounties ; Audio Clips" -args "0"

call_tx -pkgpath "gno.land/r/nym-croft001/rsvp/v0" -func "Configure" \
  -args "$DEV_H/luna-lights" -args "Luna Lights Fest" -args "50"

echo ""
echo "Local gnodev seeded! Open:"
echo "  Landing:   http://127.0.0.1:8888/r/nym-croft001/croft/v0"
echo "  Onboard:   http://127.0.0.1:8888/r/nym-croft001/croft/v0:start"
echo "  Community: http://127.0.0.1:8888/r/nym-croft001/croft/v0:$DEV_H/builders-guild"
echo "  Event:     http://127.0.0.1:8888/r/nym-croft001/croft/v0:$DEV_H/luna-lights"
echo "  Project:   http://127.0.0.1:8888/r/nym-croft001/croft/v0:$DEV_H/atlas-sync"
echo "  Campaign:  http://127.0.0.1:8888/r/nym-croft001/croft/v0:$DEV_H/small-acts"
echo "  Portfolio: http://127.0.0.1:8888/r/nym-croft001/croft/v0:$DEV_H/ada"
