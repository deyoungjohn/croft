// Package croftkit is the pure, stateless library behind Croft pages and widgets.
// It defines the Widget contract, Croftfile parser/formatter, output sanitization
// helpers, themes, and the pure core widgets (bio, links).
package croftkit

// Trust tier constants for widget kinds.
const (
	TierCore      = "core"
	TierVerified  = "verified"
	TierCommunity = "community"
)

// Byte budgets per trust tier (Blueprint §8.2).
const (
	BudgetCore      = 4096 // 4 KB
	BudgetVerified  = 2048 // 2 KB
	BudgetCommunity = 1024 // 1 KB
)

// RenderCtx is passed by value to every Widget.Render call.
// Widgets receive plain data only — never a realm handle or host state pointer.
type RenderCtx struct {
	Owner    address // page owner address
	Handle   string  // page handle (namespace or address alias)
	Cfg      string  // slot config (length-checked by host)
	Theme    string  // page theme name (ember | oak | moss)
	PagePath string  // e.g. "gno.land/r/nym-croft001/croft/v0:alice"
}

// Budget bounds the rendered output size of a single widget slot.
type Budget struct {
	MaxBytes int
}

// BudgetForTier returns the output byte budget for a widget trust tier.
// Unknown tiers fail closed to the community budget.
func BudgetForTier(tier string) Budget {
	switch tier {
	case TierCore:
		return Budget{MaxBytes: BudgetCore}
	case TierVerified:
		return Budget{MaxBytes: BudgetVerified}
	default:
		return Budget{MaxBytes: BudgetCommunity}
	}
}

// IsValidTier reports whether tier is a recognized trust tier.
func IsValidTier(tier string) bool {
	return tier == TierCore || tier == TierVerified || tier == TierCommunity
}

// Widget is implemented by every Croft renderer, first-party or third-party.
// Render must be pure with respect to host state; stateful widgets may read
// their own realm state keyed by ctx.Owner.
type Widget interface {
	Kind() string                 // e.g. "links", "bio", or "<ns>.<name>" for third-party
	Describe() string             // one-line description for the catalog (<= 120 bytes)
	ValidateCfg(cfg string) error // called by host on write and during Validate()
	Render(ctx RenderCtx) string  // markdown fragment
}
