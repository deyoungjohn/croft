package croft

import (
	"chain"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/nym-croft001/feed/v0"
	"gno.land/r/nym-croft001/poll/v0"
	"gno.land/r/nym-croft001/rsvp/v0"
	"gno.land/r/nym-croft001/tipjar/v0"
)

func TestQAFixesOwnerGuardsGoalCapDonateAndButtons(cur realm, t *testing.T) {
	owner := testutils.TestAddress("qa-owner")
	visitor := testutils.TestAddress("qa-visitor")

	// 1. Campaign auto-syncs goal cap on-chain: 100 GNOT on 50 GNOT goal must panic!
	testing.SetRealm(testing.NewUserRealm(owner))
	campHandle := QuickCreatePage(cross(cur), "campaign", "qa-camp", "QA Campaign", "woman-5", "")
	campOut := Render(campHandle)
	// Fund Privately must stack below Custom Amount (separated by blank line) and have uniform padded labels.
	if !strings.Contains(campOut, "⚡ Custom Amount") || !strings.Contains(campOut, "🕵️ Fund Privately") {
		t.Fatalf("expected stacked Custom Amount and Fund Privately buttons:\n%s", campOut)
	}
	if strings.Contains(campOut, `variant="outline" /> <gno-button`) {
		t.Fatalf("Fund Privately should stack below Custom Amount, not sit on the same line:\n%s", campOut)
	}

	testing.IssueCoins(visitor, chain.Coins{{Denom: "ugnot", Amount: 200_000_000}})
	testing.SetRealm(testing.NewUserRealm(visitor))
	testing.SetOriginCaller(visitor)
	testing.SetOriginSend(chain.Coins{{Denom: "ugnot", Amount: 100_000_000}})
	assertPanics(t, "overfund 100 GNOT on 50 GNOT campaign", func() {
		tipjar.TipPage(cross(cur), owner, campHandle, "too much")
	})
	assertPanics(t, "private overfund 100 GNOT on 50 GNOT campaign", func() {
		tipjar.TipPrivate(cross(cur), owner, campHandle, "too much privately")
	})

	// 2. Project page renders "### Donate" instead of "### Tip Jar",
	//    and Poll CreateForOwner prefills durationBlocks=0 and rejects visitors.
	testing.SetRealm(testing.NewUserRealm(owner))
	projHandle := QuickCreatePage(cross(cur), "project:technical", "qa-proj", "QA Project", "man-1", "")
	projOut := Render(projHandle)
	if !strings.Contains(projOut, "### Donate") {
		t.Fatalf("expected Project page tipjar heading to be '### Donate':\n%s", projOut)
	}
	if !strings.Contains(projOut, "func=CreateForOwner") || !strings.Contains(projOut, "durationBlocks=0") {
		t.Fatalf("expected poll CreateForOwner with durationBlocks=0 prefilled:\n%s", projOut)
	}
	if !strings.Contains(projOut, "func=PostForOwner") {
		t.Fatalf("expected timeline PostForOwner button:\n%s", projOut)
	}

	// Visitor cannot post to owner's timeline or create a poll on owner's project.
	testing.SetRealm(testing.NewUserRealm(visitor))
	assertPanics(t, "visitor PostForOwner", func() {
		feed.PostForOwner(cross(cur), owner, projHandle, "intruder post")
	})
	assertPanics(t, "visitor CreateForOwner", func() {
		poll.CreateForOwner(cross(cur), owner, projHandle, "Hijack?", "Yes ; No", 0)
	})

	// 3. Event page RSVP ConfigureForOwner prefills capacity=50 and rejects visitors.
	testing.SetRealm(testing.NewUserRealm(owner))
	evHandle := QuickCreatePage(cross(cur), "event", "qa-ev", "QA Event", "woman-3", "")
	evOut := Render(evHandle)
	if !strings.Contains(evOut, "func=ConfigureForOwner") || !strings.Contains(evOut, "capacity=50") {
		t.Fatalf("expected RSVP ConfigureForOwner with capacity=50 prefilled:\n%s", evOut)
	}
	testing.SetRealm(testing.NewUserRealm(visitor))
	assertPanics(t, "visitor ConfigureForOwner", func() {
		rsvp.ConfigureForOwner(cross(cur), owner, evHandle, "Hijack Event", 50)
	})
}
