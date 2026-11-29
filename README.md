# Croft

On-chain personal homepages on [Gno.land](https://gno.land), rendered directly by `gnoweb` with zero frontend hosting and a security-hardened third-party widget plugin system.

> **Status:** Active build for the Gnome Tavern Hackathon on Gno.land **Onyx** testnet (`onyx-1`).

## What Croft Is

Croft lets anyone publish a personal homepage that lives completely on-chain:
- **No frontend to host:** Pages are Gno realms rendered by `gnoweb`.
- **Three first-class ways to build:**
  1. **Browser builder** (`:build`) using Adena wallet and `txlink` / `<gno-button>` controls — no CLI or AI agent required.
  2. **AI agent** via `gnomcp` using [`agent/SKILL.md`](agent/SKILL.md).
  3. **Paste a Croftfile** directly into `ApplyCroftfile`.
- **Composable widgets with a security model:** Core widgets (`bio`, `links`, `guestbook`, `tipjar`, `feed`) and untrusted third-party widgets separated by trust tiers (`core`, `verified`, `community`), byte budgets, and output sanitization against `<gno-button>` and `txlink` forgery.

## Repository Layout

```text
croft/
  gno/
    p/croftkit/v0/          # Pure library: Widget interface, Croftfile parser/validator, sanitize, themes, links, bio
    r/croft/v0/             # Host realm: pages, registry, router, builder UI, metrics
    r/guestbook/v0/         # Stateful widget: Retract / Hide / Purge guestbook
    r/tipjar/v0/            # Stateful widget: non-custodial tip jar
    r/feed/v0/              # Stateful widget: "now" posts feed
    r/home/v0/              # Mode B graduated standalone homepage example
    thirdparty/dice/v0/     # Third-party widget example (separate namespace)
    thirdparty/evil/v0/     # Test-only hostile widget fixture (never deployed)
  agent/
    SKILL.md                # Croft skill for gnomcp-enabled agents
    examples/               # Sample .croft files
    templates/              # Mode B graduation templates
  scripts/                  # deploy.sh, seed.sh, e2e.sh
  docs/                     # ARCHITECTURE.md, SECURITY.md, VERIFY.md, DEMO.md, METRICS.md
```

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
