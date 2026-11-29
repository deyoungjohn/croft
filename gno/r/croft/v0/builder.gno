package croft

import (
	"strconv"
	"strings"

	"gno.land/p/moul/txlink/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

// renderBuild renders the first-class browser builder (Blueprint §5.1).
// No AI agent or CLI required — every button opens gnoweb's $help form for Adena.
func renderBuild() string {
	var b strings.Builder
	b.WriteString("# 🔥 Build your Croft\n\n")
	b.WriteString("Create your on-chain homepage in under 90 seconds using Adena — no CLI or AI agent needed.\n\n")

	// Step 1
	b.WriteString("### Step 1 — Claim your page\n\n")
	b.WriteString("Leave `handle` blank for an instant address alias, or enter your registered Gno username.\n\n")
	b.WriteString(gnoButton(txlink.NewLink("Claim").URL(), "Claim your page", "tip"))
	b.WriteString("\n\n")

	// Step 2
	b.WriteString("### Step 2 — Title & theme\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetTitle").URL(), "Set title", "outline"))
	for _, theme := range croftkit.AllThemes() {
		u := txlink.NewLink("SetTheme").AddArgs("theme", theme).URL()
		b.WriteByte(' ')
		b.WriteString(gnoButton(u, croftkit.ThemeLabel(theme), "outline"))
	}
	b.WriteString("\n\n")

	// Step 3
	b.WriteString("### Step 3 — Add widgets\n\n")
	coreButtons := []struct {
		kind, label, cfg string
	}{
		{"bio", "+ Bio", ""},
		{"links", "+ Links", ""},
		{"guestbook", "+ Guestbook", "max=200"},
		{"tipjar", "+ Tip jar", "amounts=1,5"},
		{"feed", "+ Feed", ""},
	}
	for i, cb := range coreButtons {
		if i > 0 {
			b.WriteByte(' ')
		}
		link := txlink.NewLink("AddSlot").AddArgs("kind", cb.kind)
		if cb.cfg != "" {
			link = link.AddArgs("cfg", cb.cfg)
		}
		b.WriteString(gnoButton(link.URL(), cb.label, "outline"))
	}
	b.WriteString("\n\n")

	// Step 4
	b.WriteString("### Step 4 — Or paste a Croftfile\n\n")
	b.WriteString("Have a Croftfile from an AI assistant or another Croft page? Apply everything in one transaction:\n\n")
	b.WriteString(gnoButton(txlink.NewLink("ApplyCroftfile").URL(), "Apply Croftfile", "tip"))
	b.WriteString("\n\n---\n")
	b.WriteString("[← Home](" + relativeRealmPath + ") · [Widget catalog](" + relativeRealmPath + ":catalog) · [Metrics](" + relativeRealmPath + ":metrics)\n")
	return b.String()
}

// renderEdit renders owner controls for a page (Blueprint §5.1).
// Viewable by anyone, but every action is strictly owner-gated on-chain (T1).
func renderEdit(handle string) string {
	page := getPage(handle)
	if page == nil {
		return "# Page not found\n\nNo Croft page exists at `" + croftkit.SanitizeInline(handle) + "`.\n\n[Build yours](" + relativeRealmPath + ":build)"
	}

	var b strings.Builder
	b.WriteString("# 🛠️ Edit: ")
	b.WriteString(croftkit.SanitizeInline(page.Handle))
	b.WriteString("\n\n")
	b.WriteString("_Owner: `" + page.Owner.String() + "` · All actions below require the owner's signature on-chain._\n\n")

	// Title & theme controls
	b.WriteString("## Title & theme\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetTitle").URL(), "Set title", "outline"))
	for _, theme := range croftkit.AllThemes() {
		u := txlink.NewLink("SetTheme").AddArgs("theme", theme).URL()
		b.WriteByte(' ')
		b.WriteString(gnoButton(u, croftkit.ThemeLabel(theme), "outline"))
	}
	b.WriteByte(' ')
	if page.Hidden {
		b.WriteString(gnoButton(txlink.NewLink("SetHidden").AddArgs("hidden", "false").URL(), "Republish page", "tip"))
	} else {
		b.WriteString(gnoButton(txlink.NewLink("SetHidden").AddArgs("hidden", "true").URL(), "Unpublish page", "caution outline"))
	}
	b.WriteString("\n\n")

	// Slot list with reorder & remove buttons
	b.WriteString("## Widget slots (" + strconv.Itoa(len(page.Slots)) + "/" + strconv.Itoa(croftkit.MaxSlots) + ")\n\n")
	if len(page.Slots) == 0 {
		b.WriteString("_No widgets yet._\n\n")
	} else {
		for i, slot := range page.Slots {
			idxStr := strconv.Itoa(i)
			b.WriteString("**" + strconv.Itoa(i+1) + ". `" + croftkit.SanitizeInline(slot.Kind) + "`**")
			if slot.Cfg != "" {
				b.WriteString(" — `" + croftkit.SanitizeInline(croftkit.EnforceBudget(slot.Cfg, 60)) + "`")
			}
			b.WriteString(" ")
			if i > 0 {
				upURL := txlink.NewLink("MoveSlot").AddArgs("index", idxStr, "dir", "-1").URL()
				b.WriteString(gnoButton(upURL, "↑", "outline"))
				b.WriteByte(' ')
			}
			if i < len(page.Slots)-1 {
				dnURL := txlink.NewLink("MoveSlot").AddArgs("index", idxStr, "dir", "1").URL()
				b.WriteString(gnoButton(dnURL, "↓", "outline"))
				b.WriteByte(' ')
			}
			rmURL := txlink.NewLink("RemoveSlot").AddArgs("index", idxStr).URL()
			b.WriteString(gnoButton(rmURL, "Remove", "caution outline"))
			b.WriteByte('\n')
		}
		b.WriteByte('\n')
	}

	b.WriteString("## Add a widget\n\n")
	b.WriteString(gnoButton(txlink.NewLink("AddSlot").URL(), "+ Add slot", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("ApplyCroftfile").URL(), "Apply Croftfile", "outline"))
	b.WriteString("\n\n---\n")
	b.WriteString("[View page](" + relativeRealmPath + ":" + page.Handle + ") · [Croftfile](" + relativeRealmPath + ":source:" + page.Handle + ") · [Widget catalog](" + relativeRealmPath + ":catalog)\n")
	return b.String()
}

// renderCatalog renders all active widget kinds, their trust tiers, budgets, and source paths.
func renderCatalog() string {
	var b strings.Builder
	b.WriteString("# 🧩 Croft Widget Catalog\n\n")
	b.WriteString("All registered widget kinds available in Croftfiles and the browser builder.\n\n")

	b.WriteString("| Kind | Tier | Budget | Description | Source |\n")
	b.WriteString("|---|---|---|---|---|\n")
	kinds.Iterate("", "", func(_ string, val any) bool {
		entry := val.(*KindEntry)
		if entry.Disabled {
			return false
		}
		budget := croftkit.BudgetForTier(entry.Tier).MaxBytes
		b.WriteString("| `" + entry.Kind + "` | `" + entry.Tier + "` | " + strconv.Itoa(budget) + " B | " + croftkit.SanitizeInline(entry.W.Describe()) + " | `" + entry.Source + "` |\n")
		return false
	})

	b.WriteString("\n## Trust tiers\n\n")
	b.WriteString("- **`core`** (4 KB): First-party widgets imported statically; buttons built only from validated owner config.\n")
	b.WriteString("- **`verified`** (2 KB): Third-party widgets reviewed by Croft maintainers; `<gno-button>`, txlinks, and raw HTML escaped.\n")
	b.WriteString("- **`community`** (1 KB): Unreviewed third-party widgets; strict sanitization inside a `<gno-foreign>` sandbox box.\n\n")

	b.WriteString("[← Back to Croft](" + relativeRealmPath + ") · [Build yours](" + relativeRealmPath + ":build) · [Metrics](" + relativeRealmPath + ":metrics)\n")
	return b.String()
}

func gnoButton(href, label, variant string) string {
	if variant == "" {
		return `<gno-button href="` + href + `" label="` + label + `" />`
	}
	return `<gno-button href="` + href + `" label="` + label + `" variant="` + variant + `" />`
}
