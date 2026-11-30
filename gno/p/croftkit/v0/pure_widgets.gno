package croftkit

import (
	"errors"
	"strconv"
	"strings"

	"gno.land/p/nt/markdown/sanitize/v0"
)

const (
	MaxShowcaseItems = 6
	MaxRoadmapItems  = 10
	MaxFAQItems      = 8
)

// --- 1. HeroWidget ---

// HeroWidget renders a framed hero banner with headline, optional subtitle,
// and an optional validated https:// CTA link.
// Config format: "Headline :: Subtitle [:: CTA Label=https://url]"
type HeroWidget struct{}

func (HeroWidget) Kind() string { return "hero" }

func (HeroWidget) Describe() string {
	return "Framed hero banner (Headline :: Subtitle [:: CTA=https://url])"
}

func (HeroWidget) ValidateCfg(cfg string) error {
	_, _, _, _, _, err := parseHeroCfg(cfg)
	return err
}

func (HeroWidget) Render(ctx RenderCtx) string {
	headline, subtitle, ctaLabel, ctaURL, ctaDomain, err := parseHeroCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid hero configuration._"
	}
	var b strings.Builder
	b.WriteString("<gno-frame>\n\n")
	b.WriteString("## ")
	b.WriteString(SanitizeInline(headline))
	b.WriteString("\n\n")
	if subtitle != "" {
		b.WriteString(SanitizeBlock(subtitle))
		b.WriteString("\n\n")
	}
	if ctaURL != "" {
		b.WriteString("👉 **[")
		b.WriteString(SanitizeInline(ctaLabel))
		b.WriteString("](")
		b.WriteString(ctaURL)
		b.WriteString(")** _(")
		b.WriteString(ctaDomain)
		b.WriteString(")_\n\n")
	}
	b.WriteString("</gno-frame>\n")
	return b.String()
}

func parseHeroCfg(cfg string) (headline, subtitle, ctaLabel, ctaURL, ctaDomain string, err error) {
	if len(cfg) > MaxSlotCfgBytes {
		return "", "", "", "", "", errors.New("hero config exceeds max size")
	}
	if err = CheckPrintableSingleLine(cfg); err != nil {
		return "", "", "", "", "", errors.New("hero: " + err.Error())
	}
	parts := strings.Split(strings.TrimSpace(cfg), "::")
	if len(parts) == 0 || strings.TrimSpace(parts[0]) == "" {
		return "", "", "", "", "", errors.New("hero requires a headline")
	}
	if len(parts) > 3 {
		return "", "", "", "", "", errors.New("hero accepts at most 3 '::' sections (Headline :: Subtitle :: CTA=https://url)")
	}
	headline = strings.TrimSpace(parts[0])
	if len(parts) >= 2 {
		subtitle = strings.TrimSpace(parts[1])
	}
	if len(parts) == 3 {
		cta := strings.TrimSpace(parts[2])
		if cta != "" {
			eq := strings.IndexByte(cta, '=')
			if eq <= 0 {
				return "", "", "", "", "", errors.New("hero CTA must be formatted as Label=https://url")
			}
			ctaLabel = strings.TrimSpace(cta[:eq])
			ctaURL = strings.TrimSpace(cta[eq+1:])
			if ctaLabel == "" {
				return "", "", "", "", "", errors.New("hero CTA label cannot be empty")
			}
			ctaDomain, err = ValidateHTTPSURL(ctaURL)
			if err != nil {
				return "", "", "", "", "", errors.New("hero CTA: " + err.Error())
			}
		}
	}
	return headline, subtitle, ctaLabel, ctaURL, ctaDomain, nil
}

// --- 2. ShowcaseWidget ---

type showcaseItem struct {
	Title  string
	URL    string
	Target string // domain or gno path
	Status string
	Desc   string
}

// ShowcaseWidget renders structured project or Gno realm cards.
// Config format: ';'-separated items: "Title=https://url | status | desc" or "Title=/r/ns/pkg/v0 | live | desc"
type ShowcaseWidget struct{}

func (ShowcaseWidget) Kind() string { return "showcase" }

func (ShowcaseWidget) Describe() string {
	return "Project & realm cards (max 6; Title=URL | status | desc separated by ';')"
}

func (ShowcaseWidget) ValidateCfg(cfg string) error {
	_, err := parseShowcaseCfg(cfg)
	return err
}

func (ShowcaseWidget) Render(ctx RenderCtx) string {
	items, err := parseShowcaseCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid showcase configuration._"
	}
	var b strings.Builder
	b.WriteString("### Showcase\n\n")
	for _, it := range items {
		b.WriteString("- **[")
		b.WriteString(SanitizeInline(it.Title))
		b.WriteString("](")
		b.WriteString(it.URL)
		b.WriteString(")**")
		if it.Status != "" {
			b.WriteString(" `")
			b.WriteString(SanitizeInline(it.Status))
			b.WriteString("`")
		}
		b.WriteString(" _(")
		b.WriteString(it.Target)
		b.WriteString(")_")
		if it.Desc != "" {
			b.WriteString(" — ")
			b.WriteString(SanitizeInline(it.Desc))
		}
		b.WriteByte('\n')
	}
	return b.String()
}

func parseShowcaseCfg(cfg string) ([]showcaseItem, error) {
	if len(cfg) > MaxSlotCfgBytes {
		return nil, errors.New("showcase config exceeds max size")
	}
	if err := CheckPrintableSingleLine(cfg); err != nil {
		return nil, errors.New("showcase: " + err.Error())
	}
	raw := strings.TrimSpace(cfg)
	if raw == "" {
		return nil, errors.New("showcase requires at least one item")
	}
	parts := strings.Split(raw, ";")
	items := make([]showcaseItem, 0, len(parts))
	for _, rp := range parts {
		p := strings.TrimSpace(rp)
		if p == "" {
			continue
		}
		if len(items) >= MaxShowcaseItems {
			return nil, errors.New("showcase supports at most " + strconv.Itoa(MaxShowcaseItems) + " items")
		}
		fields := strings.Split(p, "|")
		head := strings.TrimSpace(fields[0])
		eq := strings.IndexByte(head, '=')
		if eq <= 0 {
			return nil, errors.New("each showcase item must start with Title=URL")
		}
		title := strings.TrimSpace(head[:eq])
		link := strings.TrimSpace(head[eq+1:])
		if title == "" {
			return nil, errors.New("showcase item title cannot be empty")
		}
		target, err := validateShowcaseURL(link)
		if err != nil {
			return nil, errors.New("showcase '" + title + "': " + err.Error())
		}
		var status, desc string
		if len(fields) >= 2 {
			status = strings.TrimSpace(fields[1])
		}
		if len(fields) >= 3 {
			desc = strings.TrimSpace(strings.Join(fields[2:], "|"))
		}
		items = append(items, showcaseItem{
			Title:  title,
			URL:    link,
			Target: target,
			Status: status,
			Desc:   desc,
		})
	}
	if len(items) == 0 {
		return nil, errors.New("showcase requires at least one item")
	}
	return items, nil
}

// validateShowcaseURL allows either a validated https:// URL or a safe
// on-chain gnoweb package/realm path (/r/... or /p/...) with no $help txlink.
func validateShowcaseURL(raw string) (string, error) {
	if strings.HasPrefix(raw, "/r/") || strings.HasPrefix(raw, "/p/") {
		if strings.Contains(strings.ToLower(raw), "$help") {
			return "", errors.New("gno path cannot contain $help txlinks")
		}
		if strings.Contains(raw, "..") {
			return "", errors.New("gno path cannot contain '..'")
		}
		for i := 0; i < len(raw); i++ {
			c := raw[i]
			ok := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') ||
				c == '/' || c == '-' || c == '_' || c == '.' || c == ':'
			if !ok {
				return "", errors.New("gno path contains invalid character")
			}
		}
		return "gno.land" + raw, nil
	}
	return ValidateHTTPSURL(raw)
}

// --- 3. RoadmapWidget ---

type roadmapItem struct {
	Status string // done | active | planned
	Label  string
}

// RoadmapWidget renders milestones or an event schedule with status icons.
// Config format: ';'-separated items: "[done] Shipped ; [active] Testnet ; [planned] Mainnet"
type RoadmapWidget struct{}

func (RoadmapWidget) Kind() string { return "roadmap" }

func (RoadmapWidget) Describe() string {
	return "Milestones or schedule (max 10; '[done|active|planned] Label' separated by ';')"
}

func (RoadmapWidget) ValidateCfg(cfg string) error {
	_, err := parseRoadmapCfg(cfg)
	return err
}

func (RoadmapWidget) Render(ctx RenderCtx) string {
	items, err := parseRoadmapCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid roadmap configuration._"
	}
	var b strings.Builder
	b.WriteString("### Roadmap\n\n")
	for _, it := range items {
		icon := "🗓️"
		switch it.Status {
		case "done":
			icon = "✅"
		case "active":
			icon = "🚧"
		}
		b.WriteString("- ")
		b.WriteString(icon)
		b.WriteString(" **")
		b.WriteString(it.Status)
		b.WriteString(":** ")
		b.WriteString(SanitizeInline(it.Label))
		b.WriteByte('\n')
	}
	return b.String()
}

func parseRoadmapCfg(cfg string) ([]roadmapItem, error) {
	if len(cfg) > MaxSlotCfgBytes {
		return nil, errors.New("roadmap config exceeds max size")
	}
	if err := CheckPrintableSingleLine(cfg); err != nil {
		return nil, errors.New("roadmap: " + err.Error())
	}
	raw := strings.TrimSpace(cfg)
	if raw == "" {
		return nil, errors.New("roadmap requires at least one milestone")
	}
	parts := strings.Split(raw, ";")
	items := make([]roadmapItem, 0, len(parts))
	for _, rp := range parts {
		p := strings.TrimSpace(rp)
		if p == "" {
			continue
		}
		if len(items) >= MaxRoadmapItems {
			return nil, errors.New("roadmap supports at most " + strconv.Itoa(MaxRoadmapItems) + " milestones")
		}
		status := "planned"
		label := p
		if strings.HasPrefix(p, "[") {
			closeIdx := strings.IndexByte(p, ']')
			if closeIdx <= 1 {
				return nil, errors.New("invalid roadmap status prefix; use [done], [active], or [planned]")
			}
			st := strings.ToLower(strings.TrimSpace(p[1:closeIdx]))
			if st != "done" && st != "active" && st != "planned" {
				return nil, errors.New("unknown roadmap status '" + st + "' (allowed: done, active, planned)")
			}
			status = st
			label = strings.TrimSpace(p[closeIdx+1:])
		}
		if label == "" {
			return nil, errors.New("roadmap milestone label cannot be empty")
		}
		items = append(items, roadmapItem{Status: status, Label: label})
	}
	if len(items) == 0 {
		return nil, errors.New("roadmap requires at least one milestone")
	}
	return items, nil
}

// --- 4. FAQWidget ---

type faqItem struct {
	Question string
	Answer   string
}

// FAQWidget renders a list of Q&A entries.
// Config format: ';'-separated pairs: "Question? :: Answer ; Question 2? :: Answer 2"
type FAQWidget struct{}

func (FAQWidget) Kind() string { return "faq" }

func (FAQWidget) Describe() string {
	return "FAQ list (max 8; 'Question? :: Answer' separated by ';')"
}

func (FAQWidget) ValidateCfg(cfg string) error {
	_, err := parseFAQCfg(cfg)
	return err
}

func (FAQWidget) Render(ctx RenderCtx) string {
	items, err := parseFAQCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid FAQ configuration._"
	}
	var b strings.Builder
	b.WriteString("### FAQ\n\n")
	for _, it := range items {
		b.WriteString("**Q: ")
		b.WriteString(SanitizeInline(it.Question))
		b.WriteString("**\n")
		b.WriteString(SanitizeBlock(it.Answer))
		b.WriteString("\n\n")
	}
	return b.String()
}

func parseFAQCfg(cfg string) ([]faqItem, error) {
	if len(cfg) > MaxSlotCfgBytes {
		return nil, errors.New("faq config exceeds max size")
	}
	if err := CheckPrintableSingleLine(cfg); err != nil {
		return nil, errors.New("faq: " + err.Error())
	}
	raw := strings.TrimSpace(cfg)
	if raw == "" {
		return nil, errors.New("faq requires at least one 'Question :: Answer' pair")
	}
	parts := strings.Split(raw, ";")
	items := make([]faqItem, 0, len(parts))
	for _, rp := range parts {
		p := strings.TrimSpace(rp)
		if p == "" {
			continue
		}
		if len(items) >= MaxFAQItems {
			return nil, errors.New("faq supports at most " + strconv.Itoa(MaxFAQItems) + " entries")
		}
		sep := strings.Index(p, "::")
		if sep <= 0 {
			return nil, errors.New("each FAQ entry must be formatted as 'Question :: Answer'")
		}
		q := strings.TrimSpace(p[:sep])
		a := strings.TrimSpace(p[sep+2:])
		if q == "" || a == "" {
			return nil, errors.New("FAQ question and answer cannot be empty")
		}
		items = append(items, faqItem{Question: q, Answer: a})
	}
	if len(items) == 0 {
		return nil, errors.New("faq requires at least one 'Question :: Answer' pair")
	}
	return items, nil
}

// --- 5. CalloutWidget ---

// CalloutWidget renders a framed highlight box.
// Config format: "[info|tip|warning ::] Message"
type CalloutWidget struct{}

func (CalloutWidget) Kind() string { return "callout" }

func (CalloutWidget) Describe() string {
	return "Framed callout box ([info|tip|warning ::] Message)"
}

func (CalloutWidget) ValidateCfg(cfg string) error {
	_, _, err := parseCalloutCfg(cfg)
	return err
}

func (CalloutWidget) Render(ctx RenderCtx) string {
	kind, msg, err := parseCalloutCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid callout configuration._"
	}
	icon := "ℹ️"
	switch kind {
	case "tip":
		icon = "💡"
	case "warning":
		icon = "⚠️"
	}
	return "<gno-frame>\n\n" + icon + " " + SanitizeBlock(msg) + "\n\n</gno-frame>\n"
}

func parseCalloutCfg(cfg string) (kind, msg string, err error) {
	if len(cfg) > MaxSlotCfgBytes {
		return "", "", errors.New("callout config exceeds max size")
	}
	if err = CheckPrintableSingleLine(cfg); err != nil {
		return "", "", errors.New("callout: " + err.Error())
	}
	raw := strings.TrimSpace(cfg)
	if raw == "" {
		return "", "", errors.New("callout message cannot be empty")
	}
	if sep := strings.Index(raw, "::"); sep >= 0 {
		k := strings.ToLower(strings.TrimSpace(raw[:sep]))
		m := strings.TrimSpace(raw[sep+2:])
		if k != "info" && k != "tip" && k != "warning" {
			return "", "", errors.New("callout style must be info, tip, or warning")
		}
		if m == "" {
			return "", "", errors.New("callout message cannot be empty")
		}
		return k, m, nil
	}
	return "info", raw, nil
}

// --- 6. CodeWidget ---

// CodeWidget renders a safely fenced code snippet (supports '\n' for line breaks).
// Config format: "[lang ::] code snippet"
type CodeWidget struct{}

func (CodeWidget) Kind() string { return "code" }

func (CodeWidget) Describe() string {
	return "Fenced code snippet ([lang ::] snippet; use \\n for newlines)"
}

func (CodeWidget) ValidateCfg(cfg string) error {
	_, _, err := parseCodeCfg(cfg)
	return err
}

func (CodeWidget) Render(ctx RenderCtx) string {
	lang, body, err := parseCodeCfg(ctx.Cfg)
	if err != nil {
		return "_Invalid code configuration._"
	}
	return sanitize.LanguageCodeBlock(lang, body) + "\n"
}

func parseCodeCfg(cfg string) (lang, body string, err error) {
	if len(cfg) > MaxSlotCfgBytes {
		return "", "", errors.New("code config exceeds max size")
	}
	if err = CheckPrintableSingleLine(cfg); err != nil {
		return "", "", errors.New("code: " + err.Error())
	}
	raw := strings.TrimSpace(cfg)
	if raw == "" {
		return "", "", errors.New("code snippet cannot be empty")
	}
	lang = "text"
	body = raw
	if sep := strings.Index(raw, "::"); sep >= 0 {
		l := strings.ToLower(strings.TrimSpace(raw[:sep]))
		b := strings.TrimSpace(raw[sep+2:])
		if b == "" {
			return "", "", errors.New("code snippet cannot be empty")
		}
		if l != "" {
			for i := 0; i < len(l); i++ {
				c := l[i]
				if !((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_') {
					return "", "", errors.New("invalid code language '" + l + "'")
				}
			}
			lang = l
		}
		body = b
	}
	body = strings.ReplaceAll(body, `\n`, "\n")
	return lang, body, nil
}
