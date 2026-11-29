package croft

import (
	"strconv"
	"strings"

	"gno.land/p/moul/txlink/v0"
	"gno.land/p/nt/markdown/sanitize/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

const relativeRealmPath = "/r/nym-croft001/croft/v0"

// Render serves Croft's gnoweb routes:
//   - ""               landing page + latest 10 visible pages
//   - "source:<handle>" canonical Croftfile + fork button
//   - "<handle>"       rendered personal homepage
func Render(path string) string {
	switch {
	case path == "":
		return renderLanding()
	case strings.HasPrefix(path, "source:"):
		return renderSource(strings.TrimPrefix(path, "source:"))
	default:
		return renderPage(path)
	}
}

func renderLanding() string {
	var b strings.Builder
	b.WriteString("# 🔥 Croft\n\n")
	b.WriteString("Personal homepages that live completely on-chain — no frontend to host, source one click away, and third-party widgets sandboxed by tier.\n\n")

	claimURL := txlink.NewLink("Claim").URL()
	applyURL := txlink.NewLink("ApplyCroftfile").URL()
	b.WriteString(`<gno-button href="`)
	b.WriteString(claimURL)
	b.WriteString(`" label="Claim your page" variant="tip" /> `)
	b.WriteString(`<gno-button href="`)
	b.WriteString(applyURL)
	b.WriteString(`" label="Apply Croftfile" variant="outline" />`)
	b.WriteString("\n\n")

	visible := countVisiblePages()
	b.WriteString("**Live pages:** ")
	b.WriteString(strconv.Itoa(visible))
	b.WriteString("\n\n")

	b.WriteString("## Latest pages\n\n")
	shown := 0
	for i := len(pageOrder) - 1; i >= 0 && shown < 10; i-- {
		p := getPage(pageOrder[i])
		if p == nil || p.Hidden {
			continue
		}
		shown++
		displayTitle := p.Handle
		if p.Title != "" {
			displayTitle = croftkit.SanitizeInline(p.Title)
		}
		b.WriteString("- ")
		b.WriteString(croftkit.ThemeIcon(p.Theme))
		b.WriteString(" [")
		b.WriteString(displayTitle)
		b.WriteString("](")
		b.WriteString(relativeRealmPath)
		b.WriteString(":")
		b.WriteString(p.Handle)
		b.WriteString(") (`")
		b.WriteString(p.Handle)
		b.WriteString("`)\n")
	}
	if shown == 0 {
		b.WriteString("_No pages yet — be the first to claim yours!_\n")
	}
	return b.String()
}

func renderPage(handle string) string {
	page := getPage(handle)
	if page == nil || page.Hidden {
		return "# Page not found\n\nNo visible Croft page exists at `" + croftkit.SanitizeInline(handle) + "`.\n\n[← Back to Croft](" + relativeRealmPath + ")"
	}

	var b strings.Builder
	// Header: theme icon + sanitized title (or handle if title unset).
	heading := page.Handle
	if page.Title != "" {
		heading = croftkit.SanitizeInline(page.Title)
	}
	b.WriteString("# ")
	b.WriteString(croftkit.ThemeIcon(page.Theme))
	b.WriteString(" ")
	b.WriteString(heading)
	b.WriteString("\n\n")

	pagePath := realmPath + ":" + page.Handle
	for _, slot := range page.Slots {
		entry := getActiveKind(slot.Kind)
		if entry == nil {
			b.WriteString("> ⚠️ Widget unavailable (`")
			b.WriteString(croftkit.SanitizeInline(slot.Kind))
			b.WriteString("`)\n\n")
			continue
		}
		ctx := croftkit.RenderCtx{
			Owner:    page.Owner,
			Handle:   page.Handle,
			Cfg:      slot.Cfg,
			Theme:    page.Theme,
			PagePath: pagePath,
		}
		raw := entry.W.Render(ctx)
		out := croftkit.SanitizeForTier(raw, entry.Tier, entry.Source)
		if out != "" {
			b.WriteString(out)
			if !strings.HasSuffix(out, "\n") {
				b.WriteByte('\n')
			}
			b.WriteByte('\n')
		}
	}

	// Footer (Blueprint §6.3)
	b.WriteString("---\n")
	b.WriteString("Built with Croft · [view source](")
	b.WriteString(relativeRealmPath)
	b.WriteString("$source) · [Croftfile](")
	b.WriteString(relativeRealmPath)
	b.WriteString(":source:")
	b.WriteString(page.Handle)
	b.WriteString(") · [Make yours](")
	b.WriteString(relativeRealmPath)
	b.WriteString(":build)\n")
	return b.String()
}

func renderSource(handle string) string {
	src := Croftfile(handle)
	if src == "" {
		return "# Croftfile not found\n\nNo visible Croft page exists at `" + croftkit.SanitizeInline(handle) + "`."
	}

	var b strings.Builder
	b.WriteString("# Croftfile: ")
	b.WriteString(croftkit.SanitizeInline(handle))
	b.WriteString("\n\n")
	b.WriteString(sanitize.LanguageCodeBlock("text", src))
	b.WriteString("\n\n")

	forkURL := txlink.NewLink("ApplyCroftfile").AddArgs("src", src).URL()
	b.WriteString(`<gno-button href="`)
	b.WriteString(forkURL)
	b.WriteString(`" label="Fork this page" variant="tip" /> `)
	b.WriteString("[← View page](")
	b.WriteString(relativeRealmPath)
	b.WriteString(":")
	b.WriteString(handle)
	b.WriteString(")\n")
	return b.String()
}

func countVisiblePages() int {
	n := 0
	for _, h := range pageOrder {
		p := getPage(h)
		if p != nil && !p.Hidden {
			n++
		}
	}
	return n
}
