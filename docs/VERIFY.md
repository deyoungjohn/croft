# VERIFY.md — Verified Gno & Onyx APIs

Every Gno API, standard library path, interrealm behavior, and `gnomcp` capability used by Croft is verified against the actual Gno release running on Onyx (`onyx-1`) before writing code.

---

## Verified Environment Snapshot

- **Date:** 2026-11-29
- **Network:** `onyx-1` (RPC: `https://rpc.onyx.testnets.gno.land:443`)
- **Onyx Node Info:** `version: v1.0.0-rc.0`, observed block height `1506870+`
- **Local Toolchain Checked Against:** `gnolang/gno` `v1.8.0` (published 2026-11-17)

---

## M0 Verification Checklist

| ID | Item | Status | Verified Finding / Notes |
|---|---|---|---|
| V1 | Namespace registration (`r/sys/names` / `r/sys/namereg`) & realm-callable ownership check | PENDING | Check exact package path, registration function, naming rules, and read-only ownership query. |
| V2 | Sanitize package (`p/nt/markdown/sanitize/v0` or equivalent) | PENDING | Verify exact import path, exported functions (e.g. `Block*`), and `<gno-button>` escaping behavior. |
| V3 | Core stdlib / helper paths (`avl`, `txlink`, `ufmt`, `testing` helpers) | PENDING | Verify exact import paths and testing caller/coin helpers. |
| V4 | `txlink`, `$help` prefilled + free-text args, `-send` coin attachment, `<gno-button>` | PENDING | Check whether `-send` works in txlink/`$help`, and compare `<gno-button>` vs txlink links. |
| V5 | Interrealm v2 crossing syntax (`cur realm`, caller checks) & third-party `Widget` interface storage (§11.3) | PENDING | Confirm whether host can safely store & call third-party `Widget` values, or if `<gno-frame>` fallback is needed. |
| V6 | Banker API (`OriginSend`, `NewBanker(BankerTypeRealmSend)`) for non-custodial tipjar | PENDING | Verify exact package path and function signatures. |
| V7 | Block height / time source for guestbook rate limits | PENDING | Verify `chain/runtime` or `std` height/time APIs. |
| V8 | Storage-deposit payer semantics (user tx writing to realm state) | PENDING | Confirm which account pays deposits and receives refunds on delete. |
| V9 | `gnomcp` tools & session scoping (`render`, `eval`, `call`, path allowlist, spend cap, expiry) | PENDING | Check current `gnoverse/gno-mcp` release and test scoped session on Onyx. |
| V10 | `gpao` package approval latency on Onyx & `/v1` re-approval behavior | PENDING | Measure with a trivial test package on Onyx. |
