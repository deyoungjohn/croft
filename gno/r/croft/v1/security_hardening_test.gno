package croft

import (
	"chain"
	"strings"
	"testing"
	"unicode/utf8"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nym-croft001/croftkit/v1"
	"gno.land/r/nym-croft001/feed/v1"
	"gno.land/r/nym-croft001/poll/v1"
	"gno.land/r/nym-croft001/rsvp/v1"
	"gno.land/r/nym-croft001/tipjar/v1"
)

func TestPreMainnetSecurityHardening(cur realm, t *testing.T) {
	// 1. Event starter template must not reference testnet/Onyx faucet.
	evTpl := croftkit.StarterTemplate(croftkit.PageTypeEvent)
	if strings.Contains(strings.ToLower(evTpl), "onyx") || strings.Contains(strings.ToLower(evTpl), "faucet") {
		t.Fatalf("event starter template still contains testnet faucet reference:\n%s", evTpl)
	}

	// 2. Multi-byte UTF-8 title crossing MaxTitleBytes (100) must not panic in rsvp.SyncFromHost.
	evOwner := testutils.TestAddress("sec-rsvp-utf8")
	testing.SetOriginCaller(evOwner)
	testing.SetRealm(testing.NewUserRealm(evOwner))
	// 98 ASCII bytes + 4-byte emoji (bytes 98..101, straddling byte 100).
	longEmojiTitle := strings.Repeat("A", 2) + strings.Repeat("🎉", 25)
	PublishCroftfile(cross(cur), "utf8-event", "title: "+longEmojiTitle+"\ntype: event\ntheme: ember\nwidget: rsvp\n")
	if evOut := Render("utf8-event"); !utf8.ValidString(evOut) {
		t.Fatalf("rendered event output contains invalid UTF-8")
	}
	if rsvpOut := rsvp.Widget().Render(croftkit.RenderCtx{Owner: evOwner, PageID: "utf8-event"}); !utf8.ValidString(rsvpOut) {
		t.Fatalf("rsvp widget output contains invalid UTF-8")
	}

	// 3. donate funding goal must set GoalReached on render (just like tipjar).
	donOwner := testutils.TestAddress("sec-donate-owner")
	donor := testutils.TestAddress("sec-donate-donor")
	testing.SetOriginCaller(donOwner)
	testing.SetRealm(testing.NewUserRealm(donOwner))
	PublishCroftfile(cross(cur), "don-goal", "title: Open Grant\ntype: campaign\ntheme: ember\nwidget: donate | goal=10\nwidget: roadmap | [goal] 10 GNOT target\n")
	testing.IssueCoins(chain.PackageAddress(tipjarPkgPath), chain.Coins{{Denom: "ugnot", Amount: 10_000_000}})
	testing.SetOriginCaller(donor)
	testing.SetRealm(testing.NewUserRealm(donor))
	testing.SetOriginSend(chain.Coins{{Denom: "ugnot", Amount: 10_000_000}})
	tipjar.TipPage(cross(cur), donOwner, "don-goal", "Funded!")
	testing.SetOriginSend(nil)
	if !tipjar.IsGoalReached(donOwner, "don-goal", "goal=10") {
		t.Fatalf("expected donate goal to be reached")
	}
	// Verify page renders cleanly with goalReached=true on donate slot.
	if out := Render("don-goal"); !strings.Contains(out, "Open Grant") {
		t.Fatalf("expected donate campaign page to render:\n%s", out)
	}

	// 4. Single-portfolio invariant across ApplyCroftfileFor, SetTypeFor, OfferTransfer, AcceptTransfer,
	//    plus empty title rejection in ApplyCroftfileFor and community feed init in SetTypeFor.
	pOwner := testutils.TestAddress("sec-port-owner")
	pOther := testutils.TestAddress("sec-port-other")
	testing.SetOriginCaller(pOwner)
	testing.SetRealm(testing.NewUserRealm(pOwner))
	PublishCroftfile(cross(cur), "sec-port-1", "title: My Portfolio\ntype: portfolio\ntheme: ember\nwidget: bio | Hi\n")
	PublishCroftfile(cross(cur), "sec-proj-1", "title: My Project\ntype: project\ntheme: ember\nwidget: bio | Proj\n")

	assertPanics(t, "ApplyCroftfileFor duplicate portfolio", func() {
		ApplyCroftfileFor(cross(cur), "sec-proj-1", "title: Second Portfolio\ntype: portfolio\ntheme: ember\nwidget: bio | Dup\n")
	})
	assertPanics(t, "ApplyCroftfileFor empty title", func() {
		ApplyCroftfileFor(cross(cur), "sec-proj-1", "type: project\ntheme: ember\nwidget: bio | No title\n")
	})
	assertPanics(t, "SetTypeFor duplicate portfolio", func() {
		SetTypeFor(cross(cur), "sec-proj-1", "portfolio")
	})

	// SetTypeFor -> community must enable community feed so members can post.
	SetTypeFor(cross(cur), "sec-proj-1", "community")
	AddCommunityMember(cross(cur), "sec-proj-1", pOther.String())
	testing.SetOriginCaller(pOther)
	testing.SetRealm(testing.NewUserRealm(pOther))
	feed.PostAsMember(cross(cur), pOwner, "sec-proj-1", "Community enabled via SetTypeFor")

	// Portfolio transfer must be rejected if recipient already owns a portfolio.
	PublishCroftfile(cross(cur), "other-port", "title: Other Portfolio\ntype: portfolio\ntheme: oak\nwidget: bio | Other\n")
	testing.SetOriginCaller(pOwner)
	testing.SetRealm(testing.NewUserRealm(pOwner))
	assertPanics(t, "OfferTransfer portfolio to existing portfolio owner", func() {
		OfferTransfer(cross(cur), "sec-port-1", pOther)
	})

	// 5. Unique SetUsername prevents spoofing/DoS and releases old name on rename.
	u1 := testutils.TestAddress("sec-user-1")
	u2 := testutils.TestAddress("sec-user-2")
	testing.SetOriginCaller(u1)
	testing.SetRealm(testing.NewUserRealm(u1))
	SetUsername(cross(cur), "UniqueName")

	testing.SetOriginCaller(u2)
	testing.SetRealm(testing.NewUserRealm(u2))
	assertPanics(t, "duplicate username case-insensitive", func() {
		SetUsername(cross(cur), "uniquename")
	})

	// u1 renames -> releases UniqueName for u2.
	testing.SetOriginCaller(u1)
	testing.SetRealm(testing.NewUserRealm(u1))
	SetUsername(cross(cur), "UniqueName2")
	testing.SetOriginCaller(u2)
	testing.SetRealm(testing.NewUserRealm(u2))
	SetUsername(cross(cur), "UniqueName")

	// 6. feed.EditPost accepts CRLF multiline text; feed.AddMember rejects invalid pageID.
	testing.SetOriginCaller(u1)
	testing.SetRealm(testing.NewUserRealm(u1))
	feed.PostPage(cross(cur), "crlf-page", "Initial line")
	feed.EditPost(cross(cur), u1, "crlf-page", 1, "Line 1\r\nLine 2")
	assertPanics(t, "feed.AddMember invalid pageID", func() {
		feed.AddMember(cross(cur), "bad page id!!", u2)
	})

	// 7. poll.Create rejects durationBlocks > MaxDurationBlocks (int64 overflow guard).
	assertPanics(t, "poll durationBlocks overflow", func() {
		poll.Create(cross(cur), "sec-poll", "Overflow?", "Yes;No", poll.MaxDurationBlocks+1)
	})

	// 8. SetStudioURL rejects quote/space injection and invalid https URLs.
	testing.SetOriginCaller(deployerAddr)
	testing.SetRealm(testing.NewUserRealm(deployerAddr))
	origStudio := studioURL
	assertPanics(t, "SetStudioURL quote injection", func() {
		SetStudioURL(cross(cur), `https://croft.incepture.dev" onclick="alert(1)`)
	})
	assertPanics(t, "SetStudioURL userinfo phishing", func() {
		SetStudioURL(cross(cur), "https://user:pass@croft.incepture.dev")
	})
	SetStudioURL(cross(cur), "http://localhost:3000")
	SetStudioURL(cross(cur), origStudio)
}

type mutatingDescribeWidget struct {
	desc string
}

func (w *mutatingDescribeWidget) Kind() string               { return "evilns.mutdesc" }
func (w *mutatingDescribeWidget) Describe() string           { return w.desc }
func (w *mutatingDescribeWidget) ValidateCfg(string) error   { return nil }
func (w *mutatingDescribeWidget) Render(croftkit.RenderCtx) string { return "ok" }

func TestFinalPreMainnetAuditHardening(cur realm, t *testing.T) {
	// 1. No starter template may contain "onyx" or "faucet".
	for _, pt := range []string{
		croftkit.PageTypePortfolio,
		croftkit.PageTypeProject,
		croftkit.PageTypeEvent,
		croftkit.PageTypeCommunity,
		croftkit.PageTypeCampaign,
	} {
		tpl := strings.ToLower(croftkit.StarterTemplate(pt))
		if strings.Contains(tpl, "onyx") || strings.Contains(tpl, "faucet") {
			t.Fatalf("starter template %q still contains testnet reference:\n%s", pt, tpl)
		}
	}

	// 2. Admin Disable kill-switch cannot be bypassed by PublishCustomWidget,
	//    and admin-granted verified tier is preserved on valid creator updates.
	creator := testutils.TestAddress("sec-cw-creator")
	testing.SetOriginCaller(creator)
	testing.SetRealm(testing.NewUserRealm(creator))
	kind := PublishCustomWidget(cross(cur), "mod-check", "Mod Check", "Safe widget", "card", "Hi :: Sub")

	testing.SetOriginCaller(deployerAddr)
	testing.SetRealm(testing.NewUserRealm(deployerAddr))
	SetTier(cross(cur), kind, croftkit.TierVerified)

	// Creator updates widget -> verified tier must be preserved.
	testing.SetOriginCaller(creator)
	testing.SetRealm(testing.NewUserRealm(creator))
	PublishCustomWidget(cross(cur), "mod-check", "Mod Check v2", "Updated desc", "card", "Hi v2 :: Sub")
	if entry := kinds.Get(kind).(*KindEntry); entry.Tier != croftkit.TierVerified {
		t.Fatalf("expected verified tier to be preserved on update, got %q", entry.Tier)
	}

	// Admin disables widget -> creator update must panic and remain disabled.
	testing.SetOriginCaller(deployerAddr)
	testing.SetRealm(testing.NewUserRealm(deployerAddr))
	Disable(cross(cur), kind, true)

	testing.SetOriginCaller(creator)
	testing.SetRealm(testing.NewUserRealm(creator))
	assertPanics(t, "disabled custom widget self-reenable", func() {
		PublishCustomWidget(cross(cur), "mod-check", "Revived", "Bypass attempt", "card", "Revived")
	})
	if entry := kinds.Get(kind).(*KindEntry); !entry.Disabled {
		t.Fatalf("expected disabled widget to remain disabled")
	}

	// 3. Dynamic Describe() mutation after RegisterKind must not inject tabs/newlines
	//    into CommunityCatalog(), Kinds(), or :catalog.
	mw := &mutatingDescribeWidget{desc: "Clean initial description"}
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/evilns/mut/v1"))
	RegisterKind(cross(cur), mw)

	// Flip description to malicious TSV-injection payload post-registration.
	mw.desc = "forged\tcfg\ttrue\nevilns.fake\tverified\tno-code:x\tFake\tcard\tInjected\t\ttrue"
	cat := CommunityCatalog()
	if strings.Contains(cat, "evilns.fake") || strings.Contains(cat, "forged") {
		t.Fatalf("dynamic Describe() leaked into CommunityCatalog():\n%s", cat)
	}
	if !strings.Contains(cat, "Clean initial description") {
		t.Fatalf("expected snapshotted description in CommunityCatalog():\n%s", cat)
	}
	if kOut := Catalog(); strings.Contains(kOut, "forged") {
		t.Fatalf("dynamic Describe() leaked into Catalog():\n%s", kOut)
	}
}
