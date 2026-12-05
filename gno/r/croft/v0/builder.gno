package croft

import (
	"strconv"
	"strings"

	"gno.land/p/moul/txlink/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

// renderStart renders Croft's guided onboarding flow (:start).
func renderStart() string {
	var b strings.Builder
	b.WriteString("# " + inlineCroftIcon() + " Welcome to Croft\n\n")
	b.WriteString("Croft is a community-first on-chain space on Gno.land. You **never** need to create a portfolio to participate — any Adena wallet can join communities, RSVP to events, vote in polls, sign guestbooks, and send tips right away.\n\n")
	b.WriteString("> [!TIP]\n> **New to Croft?** Start by setting your display name & avatar in Step 1 (takes 1 transaction). Your name and PFP will immediately appear when you comment, sign guestbooks, donate, or RSVP across every Croft page.\n\n")

	// Step 1: Optional Profile & Visual Avatar Picker
	b.WriteString("## 1. Set your display name & PFP (optional)\n\n")
	b.WriteString("Pick a built-in avatar below (zero hosting needed) or paste any custom `https://` image URL. Adena will prompt you for your preferred `displayName`.\n\n")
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

	// Step 2: Launch any page type directly
	b.WriteString("## 2. Launch a page in 1 transaction (optional)\n\n")
	b.WriteString("> [!TIP]\n> **How page creation works:** Both `slug` (e.g. `my-guild`, lowercase letters/digits/`-`) and `title` are required. `avatar` (`mike`..`zara` or `https://...`) and `coverImgURL` (`https://...`) are optional. After creating your page, open it and click **Edit page** in the footer to customize or add widgets directly to that page.\n\n")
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
func renderBuild() string {
	var b strings.Builder
	b.WriteString("# " + inlineCroftIcon() + " Build your Croft\n\n")
	b.WriteString("Publish any on-chain page in under 90 seconds using Adena — no portfolio required, no CLI or AI agent needed. New here? Try the [guided onboarding & avatar picker](" + relativeRealmPath + ":start).\n\n")

	// Quick-start 1-click creator with explicit slug/title & blank page options
	b.WriteString("### Quick Start — Create a page from a template or start blank (1 transaction)\n\n")
	b.WriteString("> [!TIP]\n> **Required fields:** Enter a short `slug` (e.g. `demo-day`) and a `title`. Leave `avatar` blank to use the enlarged page-type icon on Community/Event/Project/Campaign pages, or enter a preset name (`mike`, `daniel`, `marcus`, `leo`, `david`, `maya`, `jenny`, `sofia`, `clara`, `zara`) or custom `https://` URL.\n\n")
	writeQuickCreateButtons(&b)
	b.WriteString("\n\n")

	// Step 1
	b.WriteString("### Step 1 — Claim a registered Gno username handle (optional)\n\n")
	b.WriteString("You can claim your registered Gno username at any time (even after creating pages under your address alias), or create up to " + strconv.Itoa(MaxPagesPerOwner) + " pages.\n\n")
	b.WriteString(gnoButton(txlink.NewLink("Claim").URL(), "Claim handle", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("CreatePage").URL(), "+ Create sub-page", "outline"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("SetProfile").URL(), "Set display name & PFP", "outline"))
	b.WriteString("\n\n")

	// Step 2 — Always page-targeted (*For) so multi-page owners never edit the wrong page
	b.WriteString("### Step 2 — Edit a page's title & theme\n\n")
	b.WriteString("> [!NOTE]\n> **Multi-page tip:** Every button below asks for the target page `handle` (e.g. `g1xxxx/my-page`) so edits always go to the exact page you choose. Even easier: open any page you own and click **Edit page** in its footer — your handle will be prefilled automatically.\n\n")
	b.WriteString(gnoButton(txlink.NewLink("SetTitleFor").URL(), "Set title", "outline"))
	for _, theme := range croftkit.AllThemes() {
		u := txlink.NewLink("SetThemeFor").AddArgs("theme", theme).URL()
		b.WriteByte(' ')
		b.WriteString(gnoButton(u, croftkit.ThemeLabel(theme), "outline"))
	}
	b.WriteString("\n\n")

	// Step 3 — Page-targeted AddSlotFor (no space-encoded placeholder strings!)
	b.WriteString("### Step 3 — Add widgets to a specific page\n\n")
	writeWidgetTips(&b)
	writeAddWidgetButtons(&b, "")
	b.WriteString("\n\n")

	// Step 4
	b.WriteString("### Step 4 — Or paste a Croftfile\n\n")
	b.WriteString("Have a Croftfile from an AI assistant or another Croft page? Apply everything in one transaction:\n\n")
	b.WriteString(gnoButton(txlink.NewLink("ApplyCroftfile").URL(), "Apply Croftfile", "tip"))
	b.WriteByte(' ')
	b.WriteString(gnoButton(txlink.NewLink("ApplyCroftfileFor").URL(), "Apply Croftfile to specific page", "outline"))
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
	b.WriteString("\n\n**Or start completely blank (0 prefilled widgets — build to your taste):**\n\n")
	for i, pt := range croftkit.AllPageTypes() {
		if i > 0 {
			b.WriteByte(' ')
		}
		u := txlink.NewLink("CreateBlankPage").AddArgs("pageType", pt).URL()
		b.WriteString(gnoButton(u, "✨ Blank "+croftkit.PageTypeLabel(pt), "outline"))
	}
}

func writeWidgetTips(b *strings.Builder) {
	b.WriteString("> [!TIP]\n")
	b.WriteString("> **Widget config quick reference** (leave `cfg` blank for `feed`, `poll`, `rsvp`):\n")
	b.WriteString("> - `bio`: Plain markdown text\n")
	b.WriteString("> - `links`: `GitHub=https://github.com/you ; Docs=https://docs.gno.land`\n")
	b.WriteString("> - `hero`: `Headline :: Subtitle :: Button=https://url :: Status`\n")
	b.WriteString("> - `donate` / `tipjar`: `amounts=1,5` (or campaign: `amounts=10,25,50 ; goal=50 ; label=My Goal`)\n")
	b.WriteString("> - `guestbook`: `max=200`\n")
	b.WriteString("> - `roadmap`: `[done] MVP ; [active] Testnet ; [planned] Mainnet`\n")
	b.WriteString("> - `faq`: `Question? :: Answer. ; Second Q? :: Second answer.`\n\n")
}

func writeAddWidgetButtons(b *strings.Builder, prefillHandle string) {
	coreButtons := []struct {
		kind, label, cfg string
	}{
		{"hero", "+ Hero", ""},
		{"bio", "+ Bio", ""},
		{"links", "+ Links", ""},
		{"experience", "+ Experience", ""},
		{"schedule", "+ Schedule", ""},
		{"services", "+ Services", ""},
		{"showcase", "+ Showcase", ""},
		{"roadmap", "+ Roadmap", ""},
		{"faq", "+ FAQ", ""},
		{"callout", "+ Callout", ""},
		{"code", "+ Code", ""},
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
		link := txlink.NewLink("AddSlotFor")
		if prefillHandle != "" {
			link = link.AddArgs("handle", prefillHandle)
		}
		link = link.AddArgs("kind", cb.kind)
		if cb.cfg != "" {
			link = link.AddArgs("cfg", cb.cfg)
		}
		b.WriteString(gnoButton(link.URL(), cb.label, "outline"))
	}
}

// renderEdit renders owner controls for a page (Blueprint §5.1).
func renderEdit(handle string) string {
	page := getPage(handle)
	if page == nil {
		return "# Page not found\n\nNo Croft page exists at `" + croftkit.SanitizeInline(handle) + "`.\n\n[Build yours](" + relativeRealmPath + ":build)"
	}

	var b strings.Builder
	b.WriteString("# 🛠️ Edit: ")
	b.WriteString(croftkit.SanitizeInline(page.Handle))
	b.WriteString("\n\n")
	b.WriteString("_Owner: `" + page.Owner.String() + "` · Every button on this page is prefilled for `" + croftkit.SanitizeInline(page.Handle) + "`._\n\n")
	b.WriteString("> [!TIP]\n> **Editing this page:** Click **✏️ Edit** next to any widget below to customize its text in place, or click any **+ Widget** button under *Add a widget* to append a new block directly to `" + croftkit.SanitizeInline(page.Handle) + "`.\n\n")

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

	// Slot list with Edit, reorder & remove buttons
	b.WriteString("## Widget slots (" + strconv.Itoa(len(page.Slots)) + "/" + strconv.Itoa(croftkit.MaxSlots) + ")\n\n")
	if len(page.Slots) == 0 {
		b.WriteString("_No widgets yet — add your first widget below!_\n\n")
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
			edURL := txlink.NewLink("EditSlotFor").AddArgs("handle", page.Handle, "index", idxStr).URL()
			b.WriteString(gnoButton(edURL, "✏️ Edit", "outline"))
			b.WriteByte(' ')
			rmURL := txlink.NewLink("RemoveSlotFor").AddArgs("handle", page.Handle, "index", idxStr).URL()
			b.WriteString(gnoButton(rmURL, "Remove", "caution outline"))
			b.WriteByte('\n')
		}
		b.WriteByte('\n')
	}

	b.WriteString("## Add a widget to `" + croftkit.SanitizeInline(page.Handle) + "`\n\n")
	writeWidgetTips(&b)
	writeAddWidgetButtons(&b, page.Handle)
	b.WriteString("\n\n")
	b.WriteString(gnoButton(txlink.NewLink("AddSlotFor").AddArgs("handle", page.Handle).URL(), "+ Add custom/3rd-party slot", "tip"))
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
