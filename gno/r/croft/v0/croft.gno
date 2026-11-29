package croft

import (
	"chain/runtime"
	"strconv"
	"strings"
	"unicode/utf8"

	"gno.land/p/nym-croft001/croftkit/v0"
	susers "gno.land/r/sys/users"
)

// Claim creates a new Croft page for the calling user (one page per owner).
// An empty handle assigns an address alias (first 10 chars of the address).
// A non-empty handle requires that the caller owns that registered namespace
// in r/sys/users (or matches the caller's own address).
func Claim(cur realm, handle string) {
	caller := requireUserCaller(cur)
	if byOwner.Has(caller.String()) {
		panic("caller already owns a Croft page")
	}

	h := strings.TrimSpace(handle)
	if h == "" {
		h = makeAddressAlias(caller)
	} else {
		if err := validateHandleChars(h); err != nil {
			panic("invalid handle: " + err.Error())
		}
		if !ownsNamespace(caller, h) {
			panic("handle requires ownership of the registered namespace")
		}
		if pages.Has(h) {
			panic("handle is already claimed")
		}
	}

	createPage(caller, h)
	recordAction(caller, "Claim")
}

// ApplyCroftfile parses, validates, and applies a Croftfile to the caller's page.
// If the caller does not yet have a page, one is implicitly claimed with an
// address alias.
func ApplyCroftfile(cur realm, src string) {
	caller := requireUserCaller(cur)
	spec, errs := validateSpec(src)
	if len(errs) > 0 {
		panic("invalid croftfile:\n" + strings.Join(errs, "\n"))
	}

	page := getOrCreatePage(caller)
	page.Title = spec.Title
	page.Theme = spec.Theme
	page.Slots = spec.Slots
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "ApplyCroftfile")
}

// SetTitle updates the title of the caller's page.
func SetTitle(cur realm, title string) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	t := strings.TrimSpace(title)
	if t == "" {
		panic("title cannot be empty")
	}
	if err := croftkit.CheckPrintableSingleLine(t); err != nil {
		panic("invalid title: " + err.Error())
	}
	if utf8.RuneCountInString(t) > croftkit.MaxTitleChars {
		panic("title exceeds max length of " + strconv.Itoa(croftkit.MaxTitleChars) + " characters")
	}

	page.Title = t
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "SetTitle")
}

// SetTheme updates the theme of the caller's page (ember | oak | moss).
func SetTheme(cur realm, theme string) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	t := strings.TrimSpace(theme)
	if !croftkit.IsValidTheme(t) {
		panic("unknown theme: " + t)
	}

	page.Theme = t
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "SetTheme")
}

// AddSlot appends a validated widget slot to the caller's page.
func AddSlot(cur realm, kind, cfg string) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	if len(page.Slots) >= croftkit.MaxSlots {
		panic("page already has max slots (" + strconv.Itoa(croftkit.MaxSlots) + ")")
	}
	k := strings.TrimSpace(kind)
	c := strings.TrimSpace(cfg)
	if len(c) > croftkit.MaxSlotCfgBytes {
		panic("widget config exceeds max size")
	}
	entry := getActiveKind(k)
	if entry == nil {
		panic("widget kind not found or disabled: " + k)
	}
	if err := entry.W.ValidateCfg(c); err != nil {
		panic("invalid widget config: " + err.Error())
	}

	page.Slots = append(page.Slots, croftkit.Slot{Kind: k, Cfg: c})
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "AddSlot")
}

// RemoveSlot removes the slot at index from the caller's page.
func RemoveSlot(cur realm, index int) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	if index < 0 || index >= len(page.Slots) {
		panic("slot index out of range")
	}
	page.Slots = append(page.Slots[:index], page.Slots[index+1:]...)
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "RemoveSlot")
}

// MoveSlot moves the slot at index up (dir < 0) or down (dir > 0) by one position.
func MoveSlot(cur realm, index, dir int) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	if index < 0 || index >= len(page.Slots) {
		panic("slot index out of range")
	}
	target := index
	if dir < 0 {
		target = index - 1
	} else if dir > 0 {
		target = index + 1
	} else {
		return
	}
	if target < 0 || target >= len(page.Slots) {
		panic("cannot move slot out of bounds")
	}
	page.Slots[index], page.Slots[target] = page.Slots[target], page.Slots[index]
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "MoveSlot")
}

// SetHidden unpublishes (hidden=true) or republishes (hidden=false) the caller's page.
func SetHidden(cur realm, hidden bool) {
	caller := requireUserCaller(cur)
	page := requireOwnedPage(caller)

	page.Hidden = hidden
	page.Updated = runtime.ChainHeight()
	recordAction(caller, "SetHidden")
}

// --- Read-only functions (safe for qeval) ---

// Validate parses a Croftfile and validates every slot against its registered
// widget kind. Returns "ok" or a newline-separated list of human-readable errors.
func Validate(src string) string {
	_, errs := validateSpec(src)
	if len(errs) == 0 {
		return "ok"
	}
	return strings.Join(errs, "\n")
}

// Catalog returns a plain-text catalog of all active widget kinds, tiers, and descriptions.
func Catalog() string {
	var b strings.Builder
	kinds.Iterate("", "", func(key string, val any) bool {
		entry := val.(*KindEntry)
		if entry.Disabled {
			return false
		}
		b.WriteString(entry.Kind)
		b.WriteString(" [")
		b.WriteString(entry.Tier)
		b.WriteString("] — ")
		b.WriteString(entry.W.Describe())
		b.WriteByte('\n')
		return false
	})
	return b.String()
}

// PageOf returns the handle owned by owner (bech32 address string), or "".
func PageOf(owner string) string {
	v := byOwner.Get(owner)
	if v == nil {
		return ""
	}
	return v.(string)
}

// Croftfile exports the canonical Croftfile for a visible page, or "" if not found/hidden.
func Croftfile(handle string) string {
	page := getPage(handle)
	if page == nil || page.Hidden {
		return ""
	}
	return croftkit.Format(croftkit.Spec{
		Title: page.Title,
		Theme: page.Theme,
		Slots: page.Slots,
	})
}

// --- Internal helpers ---

func requireUserCaller(cur realm) address {
	caller := cur.Previous()
	if !caller.IsUserCall() {
		panic("user EOA call required; realm callers are rejected")
	}
	return caller.Address()
}

func requireOwnedPage(caller address) *Page {
	h := PageOf(caller.String())
	if h == "" {
		panic("caller does not own a Croft page; call Claim first")
	}
	page := getPage(h)
	if page == nil || page.Owner != caller {
		panic("unauthorized: caller is not the page owner")
	}
	return page
}

func getPage(handle string) *Page {
	v := pages.Get(handle)
	if v == nil {
		return nil
	}
	return v.(*Page)
}

func getOrCreatePage(caller address) *Page {
	if h := PageOf(caller.String()); h != "" {
		return getPage(h)
	}
	return createPage(caller, makeAddressAlias(caller))
}

func createPage(owner address, handle string) *Page {
	now := runtime.ChainHeight()
	page := &Page{
		Handle:  handle,
		Owner:   owner,
		Theme:   croftkit.DefaultTheme,
		Created: now,
		Updated: now,
	}
	pages.Set(handle, page)
	byOwner.Set(owner.String(), handle)
	pageOrder = append(pageOrder, handle)
	return page
}

func getActiveKind(kind string) *KindEntry {
	v := kinds.Get(kind)
	if v == nil {
		return nil
	}
	entry := v.(*KindEntry)
	if entry.Disabled {
		return nil
	}
	return entry
}

func ownsNamespace(caller address, handle string) bool {
	if handle == caller.String() {
		return true
	}
	data, isCurrent := susers.ResolveName(handle)
	if data == nil || !isCurrent {
		return false
	}
	return data.Addr() == caller
}

func makeAddressAlias(caller address) string {
	s := caller.String()
	if len(s) >= 10 {
		alias := s[:10]
		if !pages.Has(alias) {
			return alias
		}
	}
	return s
}

func validateHandleChars(h string) error {
	if len(h) < 3 || len(h) > 40 {
		return errMsg("handle length must be 3..40 characters")
	}
	for i := 0; i < len(h); i++ {
		c := h[i]
		isLower := c >= 'a' && c <= 'z'
		isDigit := c >= '0' && c <= '9'
		if !isLower && !isDigit && c != '-' && c != '_' {
			return errMsg("handle may contain only lowercase letters, digits, '-', '_'")
		}
	}
	// Reserve built-in route prefixes so pages cannot shadow realm routes.
	switch h {
	case "build", "catalog", "metrics", "edit", "source":
		return errMsg("handle is reserved")
	}
	return nil
}

func validateSpec(src string) (croftkit.Spec, []string) {
	spec, err := croftkit.Parse(src)
	if err != nil {
		return croftkit.Spec{}, []string{err.Error()}
	}
	var errs []string
	for i, slot := range spec.Slots {
		entry := getActiveKind(slot.Kind)
		if entry == nil {
			errs = append(errs, "slot "+strconv.Itoa(i+1)+": unknown or disabled widget kind '"+slot.Kind+"'")
			continue
		}
		if err := entry.W.ValidateCfg(slot.Cfg); err != nil {
			errs = append(errs, "slot "+strconv.Itoa(i+1)+" ("+slot.Kind+"): "+err.Error())
		}
	}
	return spec, errs
}

type simpleErr string

func (e simpleErr) Error() string { return string(e) }
func errMsg(s string) error       { return simpleErr(s) }
