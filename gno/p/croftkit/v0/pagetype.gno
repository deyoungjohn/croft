package croftkit

import (
	"errors"
	"strconv"
	"strings"
)

// Page types supported by Croft (DEC-006).
const (
	PageTypePortfolio = "portfolio"
	PageTypePersonal  = "portfolio" // alias kept for backward compatibility
	PageTypeProject   = "project"
	PageTypeEvent     = "event"
	PageTypeCommunity = "community"
	PageTypeCampaign  = "campaign"
	DefaultPageType   = PageTypePortfolio

	MaxTags     = 5
	MaxTagChars = 24
)

// AllPageTypes returns the supported page types in canonical display order.
func AllPageTypes() []string {
	return []string{
		PageTypePortfolio,
		PageTypeProject,
		PageTypeEvent,
		PageTypeCommunity,
		PageTypeCampaign,
	}
}

// NormalizePageType maps legacy aliases (e.g. "personal") to their canonical type.
func NormalizePageType(t string) string {
	s := strings.ToLower(strings.TrimSpace(t))
	if s == "personal" {
		return PageTypePortfolio
	}
	return s
}

// IsValidPageType reports whether t is a recognized Croft page type.
func IsValidPageType(t string) bool {
	switch NormalizePageType(t) {
	case PageTypePortfolio, PageTypeProject, PageTypeEvent, PageTypeCommunity, PageTypeCampaign:
		return true
	default:
		return false
	}
}

// PageTypeLabel returns the icon + human label for a page type.
func PageTypeLabel(t string) string {
	switch NormalizePageType(t) {
	case PageTypeProject:
		return "🚀 Project"
	case PageTypeEvent:
		return "📅 Event"
	case PageTypeCommunity:
		return "🏛️ Community"
	case PageTypeCampaign:
		return "🎯 Campaign"
	default:
		return "💼 Portfolio"
	}
}

// ParseTags validates and normalizes a comma-separated tag list (<= MaxTags).
func ParseTags(raw string) ([]string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, nil
	}
	parts := strings.Split(trimmed, ",")
	seen := make(map[string]bool, len(parts))
	tags := make([]string, 0, len(parts))
	for _, p := range parts {
		tag := strings.ToLower(strings.TrimSpace(p))
		if tag == "" {
			continue
		}
		if err := ValidateTag(tag); err != nil {
			return nil, err
		}
		if seen[tag] {
			continue
		}
		if len(tags) >= MaxTags {
			return nil, errors.New("at most " + strconv.Itoa(MaxTags) + " tags are allowed")
		}
		seen[tag] = true
		tags = append(tags, tag)
	}
	return tags, nil
}

// ValidateTag checks that a single tag is 2..MaxTagChars lowercase ASCII/digits/'-'.
func ValidateTag(tag string) error {
	if len(tag) < 2 || len(tag) > MaxTagChars {
		return errors.New("tag '" + tag + "' must be 2.." + strconv.Itoa(MaxTagChars) + " characters")
	}
	for i := 0; i < len(tag); i++ {
		c := tag[i]
		isLower := c >= 'a' && c <= 'z'
		isDigit := c >= '0' && c <= '9'
		if !isLower && !isDigit && c != '-' {
			return errors.New("tag '" + tag + "' may contain only lowercase letters, digits, '-'")
		}
	}
	if tag[0] == '-' || tag[len(tag)-1] == '-' {
		return errors.New("tag '" + tag + "' cannot start or end with '-'")
	}
	return nil
}

// StarterTemplate returns a valid, ready-to-apply starter Croftfile for pageType.
func StarterTemplate(pageType string) string {
	switch pageType {
	case PageTypeProject:
		return `title: My Gno Project
type: project
tags: gno, opensource
theme: ember
widget: hero | Build on Gno.land :: Zero-hosting smart contracts rendered straight to the web :: GitHub=https://github.com/gnolang/gno
widget: showcase | Core Realm=/r/nym-croft001/croft/v0 | live | Main on-chain package ; Docs=https://docs.gno.land | docs | Architecture & guides
widget: roadmap | [done] Architecture & security tests ; [active] Onyx testnet launch ; [planned] Mainnet gpao submission
widget: feed
widget: tipjar | amounts=1,5
widget: guestbook | max=200
`
	case PageTypeEvent:
		return `title: Gno Builders Meetup
type: event
tags: meetup, gno, community
theme: oak
widget: hero | Gno Builders Meetup :: Friday 18:00 UTC — Demos, lightning talks, and Q&A :: Venue Info=https://gno.land
widget: rsvp
widget: callout | tip :: Bring your Adena wallet to RSVP, sign the Q&A wall, and interact live on Onyx.
widget: roadmap | [done] Doors & welcome ; [active] Live realm demos ; [planned] Open Q&A & networking
widget: faq | Do I need GNOT? :: Grab free testnet GNOT from the Onyx faucet. ; Can I demo my realm? :: Drop your realm path in the Q&A wall below!
widget: guestbook | max=240
`
	case PageTypeCommunity:
		return `title: Builders Guild Hub
type: community
tags: dao, guild, builders
theme: moss
widget: hero | Builders Guild :: Open community coordinating packages, reviews, and grants on Gno.land
widget: links | Docs=https://docs.gno.land ; GitHub=https://github.com/gnolang/gno
widget: poll
widget: feed
widget: faq | How do I join? :: Introduce yourself in the guestbook below. ; How are decisions made? :: Proposals are discussed openly and voted on-chain.
widget: guestbook | max=240
`
	case PageTypeCampaign:
		return `title: Fund Open Gno Docs
type: campaign
tags: grant, funding, docs
theme: ember
widget: hero | Fund Open Gno Docs :: Community-backed translation and tutorial sprint — 100% non-custodial GNOT forwarding
widget: tipjar | amounts=1,5,25 ; goal=100 ; label=Fund Open Gno Docs
widget: callout | info :: Every contribution is forwarded immediately to the maintainer in the same transaction (zero escrow custody).
widget: roadmap | [done] Outline & glossary ; [active] First 10 tutorials ; [planned] Full video walkthroughs
widget: feed
widget: guestbook | max=200
`
	default:
		return `title: Alice — Product Designer & Gno Builder
type: portfolio
tags: gno, design, builder, portfolio
theme: ember
widget: hero | Hello! I'm Alice :: Product designer & Gno smart-contract builder based in Lagos. Crafting zero-hosting on-chain web experiences. :: Talk with me=https://github.com/deyoungjohn/croft :: 🟢 Available for work
widget: experience | Lead Gno Builder @ Croft (2025 - Present) ; Senior Product Designer @ Studio (2022 - 2025) ; Frontend Engineer @ Web3 Labs (2020 - 2022) || Gnome Tavern Finalist (2026) ; 50+ Projects Shipped (6+ Years) ; 10+ Live Gno Realms (Onyx)
widget: services | Gno Realm Architecture :: End-to-end Interrealm v2 realms with zero external hosting. ; Product & gnoweb Design :: Clean, scannable markdown UIs with interactive txlink flows.
widget: showcase | Croft Platform=/r/nym-croft001/croft/v0 | live | Composable on-chain page platform with untrusted plugin sandboxing ; Croft Poll=/r/nym-croft001/poll/v0 | live | 1-address-1-vote on-chain signaling widget ; Croft RSVP=/r/nym-croft001/rsvp/v0 | live | Capacity-capped event seats with deposit-fair cancellation ; Mode B Home=/r/nym-croft001/home/v0 | live | Standalone realm composing Croft widgets directly
widget: links | GitHub=https://github.com/deyoungjohn/croft ; Gno.land=https://gno.land
widget: feed
widget: guestbook | max=200
widget: tipjar | amounts=1,5
`
	}
}
