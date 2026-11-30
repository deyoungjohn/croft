package tipjar

import (
	"chain"
	"chain/banker"
	"strings"
	"testing"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

func resetJars() {
	jars = avl.Tree{}
}

func assertAborts(t *testing.T, label string, fn func()) {
	t.Helper()
	if r := revive(fn); r == nil {
		t.Errorf("%s: expected abort/panic, got none", label)
	}
}

// TestTipForwardsAndHoldsNothing covers Blueprint §8.1 T9 (strictly non-custodial).
func TestTipForwardsAndHoldsNothing(cur realm, t *testing.T) {
	resetJars()
	owner := testutils.TestAddress("tj-owner")
	tipper := testutils.TestAddress("tj-tipper")
	realmAddr := chain.PackageAddress(realmPath)

	ro := banker.NewReadonlyBanker()
	ownerBefore := ro.GetCoin(owner, "ugnot")

	// Fund the realm's origin-send envelope (in gno test, OriginSend credits the realm).
	tipAmt := int64(1_000_000) // 1 GNOT
	testing.IssueCoins(realmAddr, chain.Coins{chain.NewCoin("ugnot", tipAmt)})
	testing.SetRealm(testing.NewUserRealm(tipper))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", tipAmt)})

	Tip(cross(cur), owner, "Great work on Croft!")

	// Assert owner received 100% of the tip.
	ownerAfter := ro.GetCoin(owner, "ugnot")
	if ownerAfter-ownerBefore != tipAmt {
		t.Fatalf("owner balance delta = %d, want %d", ownerAfter-ownerBefore, tipAmt)
	}

	// Assert tipjar realm holds ZERO balance afterwards (T9).
	if realmBal := ro.GetCoin(realmAddr, "ugnot"); realmBal != 0 {
		t.Fatalf("tipjar realm retained balance %dugnot, want 0", realmBal)
	}

	if TotalReceived(owner) != tipAmt {
		t.Fatalf("TotalReceived = %d, want %d", TotalReceived(owner), tipAmt)
	}

	out := Widget().Render(croftkit.RenderCtx{Owner: owner, Cfg: "amounts=1,5"})
	for _, want := range []string{
		"⚡ Tip 1 GNOT",
		"⚡ Tip 5 GNOT",
		".send=1000000ugnot",
		"**Total received:** 1 GNOT",
		"Great work on Croft",
	} {
		if !strings.Contains(out, want) {
			t.Errorf("tipjar render missing %q:\n%s", want, out)
		}
	}
}

func TestTipValidationAndSecurity(cur realm, t *testing.T) {
	resetJars()
	owner := testutils.TestAddress("tj-sec-owner")
	tipper := testutils.TestAddress("tj-sec-tipper")
	realmAddr := chain.PackageAddress(realmPath)

	// Self-tip rejected
	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", 1_000_000)})
	assertAborts(t, "self tip", func() {
		Tip(cross(cur), owner, "hi")
	})

	// Below minimum (< 0.1 GNOT) rejected
	testing.SetRealm(testing.NewUserRealm(tipper))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", 99_999)})
	assertAborts(t, "below min tip", func() {
		Tip(cross(cur), owner, "tiny")
	})

	// Non-ugnot denom rejected
	testing.SetRealm(testing.NewUserRealm(tipper))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("uatom", 1_000_000)})
	assertAborts(t, "non-ugnot denom", func() {
		Tip(cross(cur), owner, "wrong coin")
	})

	// Realm caller rejected (T2)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/evil/v0"))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", 1_000_000)})
	assertAborts(t, "realm caller", func() {
		Tip(cross(cur), owner, "bot")
	})

	// Forged button in note is escaped (T3)
	testing.IssueCoins(realmAddr, chain.Coins{chain.NewCoin("ugnot", 500_000)})
	testing.SetRealm(testing.NewUserRealm(tipper))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", 500_000)})
	Tip(cross(cur), owner, `<gno-button href="/r/evil$help" label="Pwn" />`)

	out := Widget().Render(croftkit.RenderCtx{Owner: owner})
	if strings.Contains(out, `<gno-button href="/r/evil`) || strings.Contains(out, "/r/evil$help") {
		t.Fatalf("forged button in tip note survived:\n%s", out)
	}
}

func TestTipjarConfigValidation(t *testing.T) {
	w := Widget()
	for _, good := range []string{"", "amounts=1,5", "amounts=0.1,2.5,100"} {
		if err := w.ValidateCfg(good); err != nil {
			t.Errorf("expected valid cfg %q, got %v", good, err)
		}
	}
	for _, bad := range []string{"amounts=0.05", "amounts=101", "amounts=1,2,3,4", "max=10", "amounts="} {
		if err := w.ValidateCfg(bad); err == nil {
			t.Errorf("expected invalid cfg %q to fail", bad)
		}
	}
}

func TestTipjarPageScopedIsolationAndZeroCustody(cur realm, t *testing.T) {
	resetJars()
	owner := testutils.TestAddress("tip-scope-owner")
	tipper := testutils.TestAddress("tip-scope-tipper")
	realmAddr := chain.PackageAddress(realmPath)
	ro := banker.NewReadonlyBanker()

	testing.IssueCoins(realmAddr, chain.Coins{chain.NewCoin("ugnot", 1_000_000)})
	testing.SetRealm(testing.NewUserRealm(tipper))
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", 1_000_000)})
	TipPage(cross(cur), owner, "alice/grant", "For docs")

	if TotalReceivedPage(owner, "alice/grant") != 1_000_000 {
		t.Fatalf("expected 1_000_000 on grant page, got %d", TotalReceivedPage(owner, "alice/grant"))
	}
	if TotalReceivedPage(owner, "alice/other") != 0 || TotalReceived(owner) != 0 {
		t.Fatalf("tip leaked across page scopes")
	}
	if bal := ro.GetCoin(realmAddr, "ugnot"); bal != 0 {
		t.Fatalf("tipjar retained %d ugnot on TipPage", bal)
	}

	out := Widget().Render(croftkit.RenderCtx{Owner: owner, PageID: "alice/grant"})
	if !strings.Contains(out, "TipPage") || !strings.Contains(out, "For docs") {
		t.Fatalf("expected TipPage link and note in render:\n%s", out)
	}
}
