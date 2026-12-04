package croft

import (
	"strconv"
	"strings"

	"gno.land/p/moul/txlink/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

// renderStart renders Croft's guided onboarding flow (:start).
// Community-centric: users can set an optional profile/PFP and participate
// immediately, or launch any page type (Community, Event, Project, Campaign,
// or Portfolio) in 1 transaction with built-in avatar presets or custom https:// images.
func renderStart() string {
	var b strings.Builder
	b.WriteString("# " + inlineCroftIcon() + " Welcome to Croft\n\n")
	b.WriteString("Croft is a community-first on-chain space on Gno.land. You **never** need to create a portfolio to participate — any Adena wallet can join communities, RSVP to events, vote in polls, sign guestbooks, and send tips right away.\n\n")

	// Step 1: Optional Profile & Visual Avatar Picker (5 male + 5 female + custom URL)
	b.WriteString("## 1. Set your display name & PFP (optional)\n\n")
	b.WriteString("Pick a built-in avatar below (zero hosting needed) or paste any custom `https://` image URL.\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetProfile").URL(), "Set display name & custom PFP", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetProfile").AddArgs("avatar", "default").URL(), "Use default avatar", "outline"))
	b.WriteString("\n\n")

	b.WriteString("### Built-in Avatars\n\n")
	b.WriteString("<gno-columns>\n\n")
	for _, id := range croftkit.MaleAvatarPresets() {
		lbl := croftkit.AvatarLabel(id)
		b.WriteString("![" + lbl + "](" + croftkit.PresetAvatarURL(id) + ")\n\n")
		b.WriteString(gnoButton(txlink.NewLink("SetProfile").AddArgs("avatar", strings.ToLower(lbl)).URL(), "Use "+lbl, "outline"))
		b.WriteString("\n\n")
	}
	b.WriteString("<gno-columns-sep />\n\n")
	for _, id := range croftkit.FemaleAvatarPresets() {
		lbl := croftkit.AvatarLabel(id)
		b.WriteString("![" + lbl + "](" + croftkit.PresetAvatarURL(id) + ")\n\n")
		b.WriteString(gnoButton(txlink.NewLink("SetProfile").AddArgs("avatar", strings.ToLower(lbl)).URL(), "Use "+lbl, "outline"))
		b.WriteString("\n\n")
	}
	b.WriteString("</gno-columns>\n\n")

	// Step 2: Launch any page type directly (no portfolio required, never overwrites)
	b.WriteString("## 2. Launch a page in 1 transaction (optional)\n\n")
	b.WriteString("Pick what you want to create — each button opens a form with fields for **slug**, **title**, **avatar** (preset like `mike` / `jenny` or custom `https://` URL), and **cover image** (`https://` URL). Creating a new page never overwrites your existing pages.\n\n")
	writeQuickCreateButtons(&b)
	b.WriteString("\n\n")

	// Step 3: Jump straight into communities
	b.WriteString("## 3. Or jump straight in\n\n")
	b.WriteString(gnoButton(relativeRealmPath+":dir/community", "🏛️ Browse Communities", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(relativeRealmPath+":dir/event", "📅 Upcoming Events", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(relativeRealmPath+":dir/active", "🔥 Most Active", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(relativeRealmPath+":build", "Advanced Builder", "outline"))
	b.WriteString("\n\n---\n")
	b.WriteString("[← Home](" + relativeRealmPath + ") · [Directory](" + relativeRealmPath + ":dir) · [Widget catalog](" + relativeRealmPath + ":catalog) · [Metrics](" + relativeRealmPath + ":metrics)\n")
	return b.String()
}

// renderBuild renders the first-class browser builder (Blueprint §5.1).
// No AI agent or CLI required — every button opens gnoweb's $help form for Adena.
func renderBuild() string {
	var b strings.Builder
	b.WriteString("# " + inlineCroftIcon() + " Build your Croft\n\n")
	b.WriteString("Publish any on-chain page in under 90 seconds using Adena — no portfolio required, no CLI or AI agent needed. New here? Try the [guided onboarding & avatar picker](" + relativeRealmPath + ":start).\n\n")

	// Quick-start 1-click creator with image/avatar inputs (never overwrites existing pages)
	b.WriteString("### Quick Start — Create any page with title, avatar & cover image (1 transaction)\n\n")
	writeQuickCreateButtons(&b)
	b.WriteString("\n\n_Tip: In the `avatar` field, enter a built-in preset (`mike`, `daniel`, `marcus`, `leo`, `david`, `maya`, `jenny`, `sofia`, `clara`, `zara`, `default`) or any `https://` image URL. In `coverImgURL`, paste any `https://` banner URL._\n\n")

	// Step 1
	b.WriteString("### Step 1 — Claim a primary handle (or create a sub-page)\n\n")
	b.WriteString("Leave `handle` blank for an instant address alias, or enter your registered Gno username. Already have a page? Create up to " + strconv.Itoa(MaxPagesPerOwner) + " pages (communities, events, project hubs, campaigns, or portfolios).\n\n")
	b.WriteString(gnoButton(txlink.NewLink("Claim").URL(), "Claim handle", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("CreatePage").URL(), "+ Create sub-page", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetProfile").URL(), "Set display name & PFP", "outline"))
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
		{"hero", "+ Hero", "Hello! I'm Alice :: Builder on Gno.land :: Talk with me=https://gno.land :: Available"},
		{"experience", "+ Experience", "Builder @ Croft (2025 - Present) || 50+ Projects Shipped (6+ Years)"},
		{"schedule", "+ Schedule", "18:00 Doors (Main) ; 19:00 Demos (Hall A) || General Pass (Free RSVP)"},
		{"services", "+ Services", "Gno Architecture :: End-to-end on-chain web apps."},
		{"bio", "+ Bio", ""},
		{"links", "+ Links", ""},
		{"showcase", "+ Showcase", "My Realm=/r/nym-croft001/croft/v0 | live | On-chain package"},
		{"roadmap", "+ Roadmap", "[done] MVP ; [active] Testnet ; [planned] Mainnet"},
		{"faq", "+ FAQ", "What is this? :: An on-chain Croft page."},
		{"callout", "+ Callout", "tip :: Welcome!"},
		{"code", "+ Code", "sh :: gno test ./..."},
		{"guestbook", "+ Guestbook", "max=200"},
		{"tipjar", "+ Tip jar", "amounts=1,5"},
		{"donate", "+ Donate", "amounts=1,5"},
		{"feed", "+ Feed", ""},
		{"poll", "+ Poll", ""},
		{"rsvp", "+ RSVP", ""},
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
	b.WriteString("[← Home](" + relativeRealmPath + ") · [Guided start](" + relativeRealmPath + ":start) · [Widget catalog](" + relativeRealmPath + ":catalog) · [Metrics](" + relativeRealmPath + ":metrics)\n")
	return b.String()
}

func writeQuickCreateButtons(b *strings.Builder) {
	first := true
	for _, pt := range croftkit.AllPageTypes() {
		if pt == croftkit.PageTypeProject {
			continue
		}
		if !first {
			b.WriteByte(' ')
		}
		first = false
		u := txlink.NewLink("QuickCreatePage").AddArgs("pageType", pt).URL()
		b.WriteString(gnoButton(u, croftkit.PageTypeLabel(pt), "tip"))
	}
	b.WriteString("\n\n**Project page templates:**\n\n")
	for i, pv := range croftkit.ProjectTemplateVariants() {
		if i > 0 {
			b.WriteByte(' ')
		}
		u := txlink.NewLink("QuickCreatePage").AddArgs("pageType", "project:"+pv).URL()
		b.WriteString(gnoButton(u, croftkit.ProjectTemplateLabel(pv), "outline"))
	}
	b.WriteString("\n\n**Or start completely blank (no prefilled template text):**\n\n")
	b.WriteString(gnoButton(txlink.NewLink("CreateBlankPage").URL(), "✨ Create blank page", "outline"))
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
	b.WriteString("_Owner: `" + page.Owner.String() + "` · Content edits require owner or editor signature; visibility, editors & transfer are strictly owner-only._\n\n")

	// Title, theme & visual style controls
	b.WriteString("## Title, theme & style\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetTitleFor").AddArgs("handle", page.Handle).URL(), "Set title", "outline"))
	for _, theme := range croftkit.AllThemes() {
		u := txlink.NewLink("SetThemeFor").AddArgs("handle", page.Handle, "theme", theme).URL()
		b.WriteByte(' ')
		b.WriteString(gnoButton(u, croftkit.ThemeLabel(theme), "outline"))
	}
	b.WriteString("\n\n**Buttons & card density:** ")
	b.WriteString(gnoButton(txlink.NewLink("SetStyleFor").AddArgs("handle", page.Handle, "buttonStyle", "filled", "cardStyle", "").URL(), "Buttons: Filled", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetStyleFor").AddArgs("handle", page.Handle, "buttonStyle", "outline", "cardStyle", "").URL(), "Buttons: Outline", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetStyleFor").AddArgs("handle", page.Handle, "buttonStyle", "", "cardStyle", "cards").URL(), "Layout: Framed Cards", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetStyleFor").AddArgs("handle", page.Handle, "buttonStyle", "", "cardStyle", "compact").URL(), "Layout: Compact", "outline"))
	b.WriteByte(' ')
	if page.Hidden {
		b.WriteString(gnoButton(txlink.NewLink("SetHiddenFor").AddArgs("handle", page.Handle, "hidden", "false").URL(), "Republish page", "tip"))
	} else {
		b.WriteString(gnoButton(txlink.NewLink("SetHiddenFor").AddArgs("handle", page.Handle, "hidden", "true").URL(), "Unpublish page", "caution outline"))
	}
	b.WriteString("\n\n")

	// Images & Avatar controls
	b.WriteString("## Images & avatar\n\n")
	b.WriteString("Set a custom `https://` cover banner or avatar URL, or pick one of the built-in avatar presets:\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetPageImagesFor").AddArgs("handle", page.Handle).URL(), "Set cover & custom avatar URL", "tip"))
	b.WriteString("\n\n")
	for i, id := range croftkit.AvatarPresets() {
		if i > 0 {
			b.WriteByte(' ')
		}
		lbl := croftkit.AvatarLabel(id)
		u := txlink.NewLink("SetPageImagesFor").AddArgs("handle", page.Handle, "avatar", strings.ToLower(lbl), "coverImgURL", "").URL()
		b.WriteString(gnoButton(u, lbl, "outline"))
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
				upURL := txlink.NewLink("MoveSlotFor").AddArgs("handle", page.Handle, "index", idxStr, "dir", "-1").URL()
				b.WriteString(gnoButton(upURL, "↑", "outline"))
				b.WriteByte(' ')
			}
			if i < len(page.Slots)-1 {
				dnURL := txlink.NewLink("MoveSlotFor").AddArgs("handle", page.Handle, "index", idxStr, "dir", "1").URL()
				b.WriteString(gnoButton(dnURL, "↓", "outline"))
				b.WriteByte(' ')
			}
			edURL := txlink.NewLink("EditSlotFor").AddArgs("handle", page.Handle, "index", idxStr, "cfg", slot.Cfg).URL()
			b.WriteString(gnoButton(edURL, "✏️ Edit", "outline"))
			b.WriteByte(' ')
			rmURL := txlink.NewLink("RemoveSlotFor").AddArgs("handle", page.Handle, "index", idxStr).URL()
			b.WriteString(gnoButton(rmURL, "Remove", "caution outline"))
			b.WriteByte('\n')
		}
		b.WriteByte('\n')
	}

	b.WriteString("## Add a widget\n\n")
	b.WriteString(gnoButton(txlink.NewLink("AddSlotFor").AddArgs("handle", page.Handle).URL(), "+ Add slot", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("ApplyCroftfileFor").AddArgs("handle", page.Handle).URL(), "Apply Croftfile", "outline"))
	b.WriteString("\n\n")

	// Editors & Ownership Transfer (owner-only)
	b.WriteString("## Editors & ownership\n\n")
	if page.Editors.Size() == 0 {
		b.WriteString("_No co-editors._\n\n")
	} else {
		b.WriteString("**Editors:**\n")
		page.Editors.Iterate("", "", func(key string, _ any) bool {
			b.WriteString("- `" + key + "` ")
			rmEd := txlink.NewLink("RemoveEditor").AddArgs("handle", page.Handle, "editor", key).URL()
			b.WriteString(gnoButton(rmEd, "Revoke", "caution outline"))
			b.WriteByte('\n')
			return false
		})
		b.WriteByte('\n')
	}
	b.WriteString(gnoButton(txlink.NewLink("AddEditor").AddArgs("handle", page.Handle).URL(), "+ Add editor", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("OfferTransfer").AddArgs("handle", page.Handle).URL(), "Offer ownership transfer", "outline"))
	if page.PendingOwner != "" {
		b.WriteString("\n\n_Pending transfer to `" + page.PendingOwner.String() + "`._ ")
		b.WriteString(gnoButton(txlink.NewLink("AcceptTransfer").AddArgs("handle", page.Handle).URL(), "Accept transfer", "tip"))
	}
	b.WriteString("\n\n---\n")
	b.WriteString("[View page](" + relativeRealmPath + ":" + page.Handle + ") · [Croftfile](" + relativeRealmPath + ":source:" + page.Handle + ") · [Widget catalog](" + relativeRealmPath + ":catalog)\n")
	return b.String()
}

// renderCatalog renders all active widget kinds, their trust tiers, budgets, and source paths.
func renderCatalog() string {
	var b strings.Builder
	b.WriteString("# " + inlineCroftIcon() + " Croft Widget Catalog\n\n")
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

	b.WriteString("[← Back to Croft](" + relativeRealmPath + ") · [Get started](" + relativeRealmPath + ":start) · [Build yours](" + relativeRealmPath + ":build) · [Metrics](" + relativeRealmPath + ":metrics)\n")
	return b.String()
}

func gnoButton(href, label, variant string) string {
	if variant == "" {
		return `<gno-button href="` + href + `" label="` + label + `" />`
	}
	return `<gno-button href="` + href + `" label="` + label + `" variant="` + variant + `" />`
}

func inlineCroftIcon() string {
	return "[![Croft](" + croftkit.CroftIconURL + ")](" + relativeRealmPath + ")"
}
