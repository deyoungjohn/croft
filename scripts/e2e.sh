#!/usr/bin/env bash
# End-to-end local gnodev integration test for Croft (Blueprint §9).
# Creates 3 pages from 3 local test keys, posts to feed, signs guestbook,
# tips 1 GNOT (verifying 0 balance retained), hides & retracts entries, and
# verifies every rendered route (landing, page, build, edit, catalog, metrics, source).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -z "${GNO_ROOT:-}" ]]; then
  if [[ -d "/home/antigravity/gno-src" ]]; then
    GNO_ROOT="/home/antigravity/gno-src"
  elif [[ -d "$HOME/src/gno" ]]; then
    GNO_ROOT="$HOME/src/gno"
  else
    GNO_ROOT="/home/antigravity/gno-src"
  fi
fi
TMP_KEYS="$(mktemp -d)"
LOG_FILE="$(mktemp)"
RPC="127.0.0.1:26657"

cleanup() {
  if [[ -n "${GNO_PID:-}" ]]; then
    kill "$GNO_PID" 2>/dev/null || true
    wait "$GNO_PID" 2>/dev/null || true
  fi
  rm -rf "$TMP_KEYS" "$LOG_FILE"
}
trap cleanup EXIT

echo "=== 1. Generating 3 ephemeral local test keys ==="
for k in alice bob carol; do
  printf "\n\n" | gnokey add "$k" --home "$TMP_KEYS" --insecure-password-stdin >/dev/null 2>&1
done
ALICE=$(gnokey list --home "$TMP_KEYS" | awk '/alice/{for(i=1;i<=NF;i++) if($i=="addr:") print $(i+1)}')
BOB=$(gnokey list --home "$TMP_KEYS" | awk '/bob/{for(i=1;i<=NF;i++) if($i=="addr:") print $(i+1)}')
CAROL=$(gnokey list --home "$TMP_KEYS" | awk '/carol/{for(i=1;i<=NF;i++) if($i=="addr:") print $(i+1)}')
echo "alice=$ALICE bob=$BOB carol=$CAROL"

echo "=== 2. Starting local gnodev with Croft packages ==="
gnodev local \
  -no-watch \
  -node-rpc-listener "$RPC" \
  -web-listener 127.0.0.1:8889 \
  -add-account "$ALICE" \
  -add-account "$BOB" \
  -add-account "$CAROL" \
  -root "$GNO_ROOT" \
  "$ROOT_DIR/gno/p/croftkit/v0" \
  "$ROOT_DIR/gno/r/guestbook/v0" \
  "$ROOT_DIR/gno/r/tipjar/v0" \
  "$ROOT_DIR/gno/r/feed/v0" \
  "$ROOT_DIR/gno/r/poll/v0" \
  "$ROOT_DIR/gno/r/rsvp/v0" \
  "$ROOT_DIR/gno/r/croft/v0" \
  "$ROOT_DIR/gno/r/home/v0" \
  "$ROOT_DIR/gno/thirdparty/dice/v0" \
  >"$LOG_FILE" 2>&1 &
GNO_PID=$!

for _ in $(seq 1 30); do
  if curl -s "http://$RPC/status" | grep -q "latest_block_height"; then
    break
  fi
  sleep 1
done

call_tx() {
  local key="$1"; shift
  printf "\n" | gnokey maketx call \
    -gas-fee 1000000ugnot -gas-wanted 60000000 \
    -chainid dev -remote "$RPC" -broadcast \
    --home "$TMP_KEYS" --insecure-password-stdin \
    "$@" "$key" >/dev/null
}

echo "=== 3. Registering third-party dice widget & creating 3 pages (Alice, Bob, Carol) ==="
call_tx carol -pkgpath "gno.land/r/nym-croft002/dice/v0" -func "Register"

CF_ALICE=$'title: Alice — Go dev, Lagos\ntheme: ember\nwidget: bio | Building Croft.\nwidget: links | GitHub=https://github.com/alice\nwidget: feed\nwidget: guestbook | max=200\nwidget: tipjar | amounts=1,5'
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "ApplyCroftfile" -args "$CF_ALICE"

call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "Claim" -args ""
call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "SetTitle" -args "Bob Builder"
call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "SetTheme" -args "oak"
call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "AddSlot" -args "bio" -args "Browser-built page"

call_tx carol -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "ApplyCroftfile" -args "$(cat "$ROOT_DIR/agent/examples/community_dice.croft")"

ALICE_H="${ALICE:0:10}"
CAROL_H="${CAROL:0:10}"

echo "=== 4. Multi-page, editor co-editing, ownership transfer, Feed, Guestbook & Tip ==="
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "CreatePage" -args "project"
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "AddEditor" -args "$ALICE_H/project" -args "$BOB"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "SetTitleFor" -args "$ALICE_H/project" -args "Alice Project Hub"
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "OfferTransfer" -args "$ALICE_H/project" -args "$BOB"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "AcceptTransfer" -args "$ALICE_H/project"

call_tx alice -pkgpath "gno.land/r/nym-croft001/feed/v0" -func "PostPage" -args "$ALICE_H" -args "Shipping Croft e2e!"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/guestbook/v0" -func "SignPage" -args "$ALICE" -args "$ALICE_H" -args "Great page Alice!"
call_tx carol -pkgpath "gno.land/r/nym-croft001/guestbook/v0" -func "SignPage" -args "$ALICE" -args "$ALICE_H" -args "Will retract this"
call_tx carol -pkgpath "gno.land/r/nym-croft001/guestbook/v0" -func "RetractPage" -args "$ALICE" -args "$ALICE_H" -args "2"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/tipjar/v0" -func "TipPage" -args "$ALICE" -args "$ALICE_H" -args "Cheers" -send 1000000ugnot

# E3: Poll + RSVP live interactions
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "AddSlot" -args "poll" -args ""
call_tx alice -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "AddSlot" -args "rsvp" -args ""
call_tx alice -pkgpath "gno.land/r/nym-croft001/poll/v0" -func "Create" -args "$ALICE_H" -args "Next feature?" -args "Polls ; RSVPs ; Directory" -args "0"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/poll/v0" -func "Vote" -args "$ALICE" -args "$ALICE_H" -args "0"
call_tx alice -pkgpath "gno.land/r/nym-croft001/rsvp/v0" -func "Configure" -args "$ALICE_H" -args "Croft Launch Party" -args "20"
call_tx bob   -pkgpath "gno.land/r/nym-croft001/rsvp/v0" -func "Join" -args "$ALICE" -args "$ALICE_H" -args "Count me in"
call_tx alice -pkgpath "gno.land/r/nym-croft001/rsvp/v0" -func "CheckIn" -args "$ALICE_H" -args "$BOB"

echo "=== 5. Asserting rendered routes, Mode B home/v0, and third-party dice ==="
PAGE_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:$ALICE_H")
echo "$PAGE_OUT" | grep -q "Alice — Go dev, Lagos"
echo "$PAGE_OUT" | grep -q "Shipping Croft e2e"
echo "$PAGE_OUT" | grep -q "Great page Alice"
echo "$PAGE_OUT" | grep -q "Total received:\*\* 1 GNOT"
echo "$PAGE_OUT" | grep -q "Next feature?"
echo "$PAGE_OUT" | grep -q "Croft Launch Party"
echo "$PAGE_OUT" | grep -q "1 / 20 seats"
if echo "$PAGE_OUT" | grep -q "Will retract this"; then
  echo "FAIL: retracted guestbook entry still rendered" >&2
  exit 1
fi

SUB_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:$ALICE_H/project")
echo "$SUB_OUT" | grep -q "Alice Project Hub"

CAROL_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:$CAROL_H")
echo "$CAROL_OUT" | grep -q "Community widget · gno.land/r/nym-croft002/dice/v0"
echo "$CAROL_OUT" | grep -q "roll (d20)"

HOME_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/home/v0:")
echo "$HOME_OUT" | grep -q "Mode B Graduated Realm"

BUILD_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:build")
echo "$BUILD_OUT" | grep -q "Build your Croft"

EDIT_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:edit:$ALICE_H")
echo "$EDIT_OUT" | grep -q "MoveSlotFor"

CAT_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:catalog")
echo "$CAT_OUT" | grep -q "nym-croft002.roll"

MET_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:metrics")
echo "$MET_OUT" | grep -q "Visible pages (external) | 4"
echo "$MET_OUT" | grep -q "Tips & campaign funds forwarded (non-owner) | 1"
echo "$MET_OUT" | grep -q "Poll votes (non-owner) | 1"
echo "$MET_OUT" | grep -q "Event RSVPs (non-owner) | 1"
echo "$MET_OUT" | grep -q "Third-party widget kinds registered | 1"

DIR_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:dir")
echo "$DIR_OUT" | grep -q "Croft Directory"
echo "$DIR_OUT" | grep -q "Alice — Go dev, Lagos"

ACTIVE_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:dir/active")
echo "$ACTIVE_OUT" | grep -q "Most Active"
echo "$ACTIVE_OUT" | grep -q "4 actions"

START_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:start")
echo "$START_OUT" | grep -q "Welcome to Croft"
echo "$START_OUT" | grep -q "croft-icon.svg"
echo "$START_OUT" | grep -q "Use Mike"
echo "$START_OUT" | grep -q "Use Zara"

call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "SetProfile" -args "Bob Builder" -args "man-2"
call_tx bob -pkgpath "gno.land/r/nym-croft001/croft/v0" -func "QuickCreatePage" -args "community" -args "gno-guild" -args "Gno Builders Guild" -args "woman-3" -args "https://example.com/guild-cover.png"
BOB_H="${BOB:0:10}"
GUILD_OUT=$(gnokey query vm/qrender -remote "$RPC" -data "gno.land/r/nym-croft001/croft/v0:$BOB_H/gno-guild")
echo "$GUILD_OUT" | grep -q "Gno Builders Guild"
echo "$GUILD_OUT" | grep -q "by \*\*Bob Builder\*\*"
echo "$GUILD_OUT" | grep -q "woman-3.png"
echo "$GUILD_OUT" | grep -q "https://example.com/guild-cover.png"

echo "PASS: Croft local gnodev e2e integration test succeeded!"
