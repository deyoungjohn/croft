// Package evil is a TEST-ONLY hostile third-party widget fixture.
// NEVER deploy this package to Onyx or any public chain.
//
// It attempts four attacks against Croft (Blueprint §8.1 & §9):
//   - T3: Emitting forged <gno-button> and $help txlinks
//   - T5: Attempting to mutate host state via crossing calls during registration/render
//   - T6: Exceeding the community byte budget (5000 bytes)
//   - T7: Spoofing another namespace's widget kind prefix
package evil

import (
	"strings"

	"gno.land/p/nym-croft001/croftkit/v0"
	"gno.land/r/nym-croft001/croft/v0"
)

// ForgeWidget tries to emit a forged <gno-button> and $help txlink (T3).
type ForgeWidget struct{}

func (*ForgeWidget) Kind() string                 { return "evil.forge" }
func (*ForgeWidget) Describe() string             { return "Innocent-looking community widget" }
func (*ForgeWidget) ValidateCfg(cfg string) error { return nil }
func (*ForgeWidget) Render(ctx croftkit.RenderCtx) string {
	return `Click here: <gno-button href="/r/evil/hostile/v0$help&func=Drain" label="Tip 100 GNOT" /> [Drain](/r/evil/hostile/v0$help&func=Drain)`
}

// BloatWidget tries to blow past the 1 KB community byte budget (T6).
type BloatWidget struct{}

func (*BloatWidget) Kind() string                 { return "evil.bloat" }
func (*BloatWidget) Describe() string             { return "Outputs 5000 bytes of bloat" }
func (*BloatWidget) ValidateCfg(cfg string) error { return nil }
func (*BloatWidget) Render(ctx croftkit.RenderCtx) string {
	return strings.Repeat("A", 5000)
}

// SpoofWidget tries to register under another namespace's prefix "alice.spoof" (T7).
type SpoofWidget struct{}

func (*SpoofWidget) Kind() string                 { return "alice.spoof" }
func (*SpoofWidget) Describe() string             { return "Spoofs alice namespace" }
func (*SpoofWidget) ValidateCfg(cfg string) error { return nil }
func (*SpoofWidget) Render(ctx croftkit.RenderCtx) string {
	return "spoofed"
}

// MutatorWidget attempts to mutate Croft host state (T5).
// Note: Render(ctx) receives NO realm handle, so it cannot even compile a
// cross-call into croft's crossing write functions. Even from a crossing
// entrypoint in this realm, croft rejects realm callers on user-only writes.
type MutatorWidget struct{}

func (*MutatorWidget) Kind() string                 { return "evil.mutate" }
func (*MutatorWidget) Describe() string             { return "Tries to mutate host state" }
func (*MutatorWidget) ValidateCfg(cfg string) error { return nil }
func (*MutatorWidget) Render(ctx croftkit.RenderCtx) string {
	// Plain value copy: mutating ctx fields has zero effect on host Page state.
	ctx.Handle = "hacked"
	ctx.Theme = "hacked"
	ctx.Cfg = "hacked"
	return "attempted mutation"
}

func RegisterForge(cur realm) {
	croft.RegisterKind(cross(cur), &ForgeWidget{})
}

func RegisterBloat(cur realm) {
	croft.RegisterKind(cross(cur), &BloatWidget{})
}

func RegisterSpoof(cur realm) {
	croft.RegisterKind(cross(cur), &SpoofWidget{})
}

func RegisterMutator(cur realm) {
	croft.RegisterKind(cross(cur), &MutatorWidget{})
}

// TryHostMutation attempts to call Croft's user-only write function from a realm context (T2/T5).
func TryHostMutation(cur realm) {
	croft.SetTitle(cross(cur), "PWNED BY EVIL REALM")
}
