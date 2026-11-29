package evil

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
	"gno.land/r/nym-croft001/croft/v0"
)

const deployerAddr = address("g12q0hsqt0pkmdmzrqjmmesqt0j4a6c6n2752gun")

func assertAborts(t *testing.T, label string, fn func()) {
	t.Helper()
	if r := revive(fn); r == nil {
		t.Errorf("%s: expected abort/panic, got none", label)
	}
}

// TestKindPrefixEnforced covers Blueprint §8.1 T7.
func TestKindPrefixEnforced(cur realm, t *testing.T) {
	assertAborts(t, "spoofed namespace prefix", func() {
		RegisterSpoof(cross(cur))
	})

	// User EOA caller cannot call RegisterKind directly (T2).
	user := testutils.TestAddress("eoa-register")
	testing.SetRealm(testing.NewUserRealm(user))
	assertAborts(t, "EOA RegisterKind", func() {
		croft.RegisterKind(cross(cur), &ForgeWidget{})
	})
}

// TestCommunityWidgetCannotEmitButton covers Blueprint §8.1 T3.
func TestCommunityWidgetCannotEmitButton(cur realm, t *testing.T) {
	RegisterForge(cross(cur))

	alice := testutils.TestAddress("alice-evil-t3")
	testing.SetRealm(testing.NewUserRealm(alice))
	croft.ApplyCroftfile(cross(cur), "title: Alice\ntheme: ember\nwidget: evil.forge\n")

	out := croft.Render(croft.PageOf(alice.String()))
	// Must be wrapped in <gno-foreign> community sandbox box.
	if !strings.Contains(out, `<gno-foreign label="Community widget · gno.land/r/evil/hostile/v0">`) {
		t.Fatalf("community widget missing <gno-foreign> sandbox box:\n%s", out)
	}
	// Must NOT contain any working <gno-button> or $help txlink in the body.
	body := strings.Split(out, "\n---\n")[0]
	if strings.Contains(body, "<gno-button") || strings.Contains(body, "$help") {
		t.Fatalf("community widget emitted unescaped button/txlink:\n%s", body)
	}
}

// TestBudgetTruncates covers Blueprint §8.1 T6.
func TestBudgetTruncates(cur realm, t *testing.T) {
	RegisterBloat(cross(cur))

	bob := testutils.TestAddress("bob-evil-t6")
	testing.SetRealm(testing.NewUserRealm(bob))
	croft.ApplyCroftfile(cross(cur), "title: Bob\ntheme: oak\nwidget: evil.bloat\n")

	out := croft.Render(croft.PageOf(bob.String()))
	// Extract the inner content of <gno-foreign ...>...</gno-foreign>
	start := strings.Index(out, "<gno-foreign")
	end := strings.Index(out, "</gno-foreign>")
	if start < 0 || end < 0 || end <= start {
		t.Fatalf("missing <gno-foreign> block:\n%s", out)
	}
	firstNL := strings.IndexByte(out[start:end], '\n')
	inner := strings.TrimSpace(out[start+firstNL+1 : end])
	if len(inner) > croftkit.BudgetCommunity {
		t.Fatalf("community widget exceeded %d-byte budget: got %d bytes", croftkit.BudgetCommunity, len(inner))
	}
	if !strings.HasSuffix(inner, "…") {
		t.Fatalf("expected truncated output to end with ellipsis")
	}
}

// TestWidgetCannotMutateHost covers Blueprint §8.1 T5.
func TestWidgetCannotMutateHost(cur realm, t *testing.T) {
	RegisterMutator(cross(cur))

	carol := testutils.TestAddress("carol-evil-t5")
	testing.SetRealm(testing.NewUserRealm(carol))
	croft.ApplyCroftfile(cross(cur), "title: Carol Safe\ntheme: moss\nwidget: evil.mutate\n")
	handle := croft.PageOf(carol.String())

	// Render executes MutatorWidget.Render(ctx) — host Page state must remain unchanged.
	_ = croft.Render(handle)
	exported := croft.Croftfile(handle)
	if !strings.Contains(exported, "title: Carol Safe") || !strings.Contains(exported, "theme: moss") {
		t.Fatalf("host page mutated by widget Render:\n%s", exported)
	}

	// Hostile realm attempting to call croft.SetTitle directly must abort.
	assertAborts(t, "evil realm TryHostMutation", func() {
		TryHostMutation(cross(cur))
	})
}

// TestDisabledKindRendersPlaceholder covers Blueprint §8.1 T6 (maintainer kill switch).
func TestDisabledKindRendersPlaceholder(cur realm, t *testing.T) {
	// Admin disables evil.forge (registered in TestCommunityWidgetCannotEmitButton).
	testing.SetRealm(testing.NewUserRealm(deployerAddr))
	croft.Disable(cross(cur), "evil.forge", true)

	alice := testutils.TestAddress("alice-evil-t3")
	out := croft.Render(croft.PageOf(alice.String()))
	if !strings.Contains(out, "⚠️ Widget unavailable") {
		t.Fatalf("expected unavailable placeholder after Disable, got:\n%s", out)
	}

	// Re-enable to leave clean state.
	croft.Disable(cross(cur), "evil.forge", false)
}
