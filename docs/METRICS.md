# METRICS.md — On-Chain Adoption & Retention Metrics

Croft renders live, verifiable on-chain adoption metrics on its landing page (`""`) and detailed metrics table (`:metrics`).

## What Is Tracked

| Metric | Source | Notes |
|---|---|---|
| **Visible pages (external)** | `r/nym-croft001/croft/v0` | Excludes hidden pages and all `admins` / `teamWallets` addresses |
| **Visible pages (total)** | `r/nym-croft001/croft/v0` | All non-hidden pages including team demo pages |
| **Unique external page actors** | `r/nym-croft001/croft/v0` | Unique non-team addresses that executed any host write (`Claim`, `ApplyCroftfile`, edits) |
| **Guestbook signatures (non-owner)** | `r/nym-croft001/guestbook/v0` | `Sign` rejects owner self-signing on-chain; tracks total signs + unique signers |
| **Tips forwarded (non-owner)** | `r/nym-croft001/tipjar/v0` | `Tip` rejects owner self-tipping on-chain; tracks total tips, unique tippers, and GNOT volume |
| **Feed updates published** | `r/nym-croft001/feed/v0` | Owner status updates (counted separately from visitor interactions) |
| **Third-party widget kinds** | `r/nym-croft001/croft/v0` | Count and list of external realms registered via `RegisterKind` |
| **Calls by function** | `r/nym-croft001/croft/v0` | Per-function write invocation counts |

## Team Wallet Exclusion Policy

Team-funded wallets do not count toward external Builder Retention Prize metrics:
- The deployer address (`g12q0hsqt0pkmdmzrqjmmesqt0j4a6c6n2752gun`) is automatically added to `admins` and `teamWallets` at `init()`.
- Any additional seed or demo keys used by `scripts/seed.sh` are registered via `AddTeamWallet(cur, addr)` so their pages and actions are excluded from external counters and clearly separated from real external users.
