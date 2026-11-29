# VERIFY.md — Verified Gno & Onyx APIs

Every Gno API, standard library path, interrealm behavior, and `gnomcp` capability used by Croft is verified against `gnolang/gno` `v1.8.0` and live Onyx (`onyx-1`) before writing production code.

---

## Verified Environment Snapshot

- **Date:** 2026-11-29
- **Network:** `onyx-1`
  - RPC: `https://rpc.onyx.testnets.gno.land:443`
  - Gnoweb: `https://onyx.testnets.gno.land`
  - Indexer: `https://indexer.onyx.testnets.gno.land/graphql/query`
  - Agent Faucet: `https://faucet-agent.onyx.testnets.gno.land`
- **Onyx Node Info:** `version: v1.0.0-rc.0`, observed block height `1506870+`
- **Onyx VM Params (live-queried):**
  - `vm:p:storage_price` = `"100ugnot"` / byte
  - `vm:p:default_deposit` = `"100000000ugnot"` (100 GNOT)
  - `vm:p:code_submission_policy` = `"inert"` (`gpao` active; 7 addresses in `vm:p:pkg_approvers`)
  - `vm:p:sysnames_pkgpath` = `"gno.land/r/sys/names"` (`IsEnabled() == true`)
  - `bank:p:restricted_denoms` = `[]` (storage deposit refunds go to the deleting tx sender)
- **Local Toolchain:** `gnolang/gno` `v1.8.0` (published 2026-11-17)
- **gnomcp Release:** `gnoverse/gno-mcp` `v0.13.1` (published 2026-11-19)

---

## M0 Verification Matrix

| ID | Item | Status | Verified Finding |
|---|---|---|---|
| **V1** | Namespace registration & realm-callable ownership check | **VERIFIED** | **Live on Onyx:** `gno.land/r/sys/namereg/v0` (`Register`, price `0ugnot`, format `^nym-[a-z]{5,13}\d{3}$`, reserved stem prefixes `gl/g1/gno/atom/atone/photon/cosmos`). **Ownership check for realms:** `gno.land/r/sys/names.IsAuthorizedAddressForNamespace(addr address, namespace string) bool` (checks both PA `g1...` and current `r/sys/users` registered name). `gno.land/r/sys/users` also exposes `IsNameTaken(name)` and `ResolveName(name) (data, isCurrent bool)`. Both `nym-croft001` and `nym-croft002` are currently available on Onyx. |
| **V2** | Sanitize & foreign sandbox packages | **VERIFIED** | **Both live on Onyx:** `gno.land/p/nt/markdown/sanitize/v0` (`InlineText`, `Block`, `BlockRich`, `Blockquote`, `URL`, `HTMLEscape`, `UserName`, `StripBidiAndZeroWidth`) and `gno.land/p/nt/markdown/foreign/v0` (`Foreign`, `ForeignWithLabel(label, body)`, `MaxBlocksPerRender()`). **Wrap-once rule:** `InlineText`, `HTMLEscape`, `Blockquote` are NOT idempotent; `Block` and `BlockRich` are idempotent. Community widgets should use `sanitize.Block` wrapped in `foreign.ForeignWithLabel("Community widget · " + source, ...)` for defense-in-depth (`<gno-foreign>` renders inside an isolated goldmark sub-instance). |
| **V3** | Core stdlib & helper paths | **VERIFIED** | **Live on Onyx:** `gno.land/p/nt/avl/v0`, `gno.land/p/nt/ufmt/v0`, `gno.land/p/moul/txlink/v0`. **Stdlib:** `chain`, `chain/banker`, `chain/runtime`, `chain/runtime/unsafe`, `chain/markdown`. **Testing helpers (`testing`):** `func TestX(cur realm, t *testing.T)`, `testing.SetRealm(testing.NewUserRealm(addr))`, `testing.SetRealm(testing.NewCodeRealm(pkgPath))`, `testing.SetOriginCaller(addr)`, `testing.SetOriginSend(coins)`, `testing.IssueCoins(addr, coins)`, `testing.SetHeight(h)`, `testing.SkipHeights(n)`. |
| **V4** | `txlink`, `$help`, `-send`, `<gno-button>` | **VERIFIED** | `gno.land/p/moul/txlink/v0` supports `txlink.NewLink("Fn").AddArgs("k1", "v1", ...).SetSend("1000000ugnot").URL()`, generating `$help&func=Fn&k1=v1&.send=1000000ugnot` (empty free-text args are simply omitted or left blank for `$help` form input). **gnoweb `<gno-button>`** (`ext_buttons.go`) is self-closing only: `<gno-button href="…" label="…" variant="…" />` (variants: `outline`, `caution`, `warning`, `info`, `note`, `tip`, `success`). |
| **V5** | Interrealm v2 crossing syntax & third-party `Widget` storage | **VERIFIED** | **Crossing syntax:** `func Fn(cur realm, ...)` and cross-call `other.Fn(cross(cur), ...)` where `cur` MUST be a bare `realm`-typed identifier (not an expression). Caller check: `caller := cur.Previous()`; user-only EOA check: `caller.IsUserCall()` (paired with `runtime.AssertOriginCall()` for payment/EOA-strict ops); realm-only check: `caller.IsCode() && !caller.IsEphemeral()`. **Empirical spike (`gno test` passed):** Host realm CAN store a third-party `Widget` interface value from another realm and call `w.Render(ctx)`. Because `Render(ctx)` receives no `cur realm` and no pointers to host state, Interrealm v2 Borrow Rule #1 + `cross(cur)` prevents the widget from mutating host state or calling crossing functions. **Note:** `<gno-frame>` (`ext_frame.go`) is only a bordered markdown card with NO attributes — it does NOT embed external realms; `<gno-foreign>` (`p/nt/markdown/foreign/v0`) is the real foreign-markdown sandbox. |
| **V6** | Banker API for non-custodial tipjar | **VERIFIED** | **`OriginSend()` is in `chain/runtime/unsafe`, NOT `chain/banker`.** Payment verification MUST use the two-guard pattern: `runtime.AssertOriginCall()` + `cur.Previous().IsUserCall()` before reading `unsafe.OriginSend()`. Forwarding uses `banker.NewBanker(banker.BankerTypeOriginSend, cur).SendCoins(cur.Address(), owner, sent)`. `BankerTypeOriginSend` is message-pinned (unpersistable) and bounded to the tx send-envelope. For read-only balance checks (e.g. asserting 0 balance), use `banker.NewReadonlyBanker().GetCoin(addr, "ugnot")` (calling `NewBanker(BankerTypeReadonly, cur)` panics). |
| **V7** | Block height / time source | **VERIFIED** | `chain/runtime.ChainHeight() int64` is available in stdlib for deterministic block-height rate limiting and purge delays. |
| **V8** | Storage-deposit payer & refund semantics | **VERIFIED** | Confirmed via `docs/resources/storage-deposit.md` and live Onyx params (`storage_price = 100ugnot`, `restricted_denoms = []`). The tx sender pays the storage deposit for net storage growth and receives the refund on net deletion. Retract/Hide/Purge design is 100% aligned with Onyx economics. |
| **V9** | `gnomcp` tools & scoped sessions (`v0.13.1`) | **VERIFIED** | Actual tool names carry the `gno_` prefix: `gno_render`, `gno_eval`, `gno_read`, `gno_packages`, `gno_account`, `gno_status`, `gno_call`, `gno_addpkg`, `gno_session_propose`, `gno_session_revoke`, `gno_auth_status`. **Path-scoped sessions ARE supported:** `gno_session_propose` accepts `profile`, `allow_paths[]`, `spend_limit`, `expires_in`, `master_address`, and returns a paste-ready `gnokey maketx session create` command; `gno_call` accepts `identity="session"`. Read tools wrap output in `<untrusted_content>`. |
| **V10** | `gpao` approval latency on Onyx & `<ns>` registration | **VERIFIED** | **Namespaces registered on Onyx:** `nym-croft001` (`g12q0hsqt0pkmdmzrqjmmesqt0j4a6c6n2752gun`, height `1507139`) and `nym-croft002` (`g10t5qrzt0h30nee5utjpluf5080e3xh80hwngh2`, height `1507140`). **gpao timing:** Deployed `gno.land/p/nym-croft001/ping/v0` at height `1507145` (`tx: 87jr2xn0CBUqpahsmI3ehbw1XkP5a5myHDJ0XRkvWkM=`); `gpao` activated it in **38 seconds** (`vm/qeval` returned `"pong"`). No 24h batch-freeze needed; standard milestone deployment cadence is safe. |
