package croft

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

func TestOnboardingProfileAndCommunityFirstQuickCreate(cur realm, t *testing.T) {
	u := testutils.TestAddress("onboard-user")
	stranger := testutils.TestAddress("onboard-stranger")
	editor := testutils.TestAddress("onboard-editor")

	// 1. User can set display name & preset PFP WITHOUT creating a portfolio or any page.
	testing.SetRealm(testing.NewUserRealm(u))
	SetProfile(cross(cur), "Ada Lovelace", "woman-2")
	if got := DisplayNameOf(u.String()); got != "Ada Lovelace" {
		t.Fatalf("expected display name 'Ada Lovelace', got %q", got)
	}
	if got := AvatarOf(u.String()); got != croftkit.PresetAvatarURL("woman-2") {
		t.Fatalf("expected woman-2 avatar URL, got %q", got)
	}
	if PageOf(u.String()) != "" {
		t.Fatalf("SetProfile must not force creating a page")
	}

	// Bad avatar scheme/preset panics.
	assertPanics(t, "bad avatar scheme", func() {
		SetProfile(cross(cur), "Ada", "javascript:alert(1)")
	})

	// 2. Fresh user can create a Community page directly in 1 tx (no Claim, no portfolio!)
	//    with a custom https:// cover image and built-in avatar.
	commHandle := QuickCreatePage(cross(cur), "community", "lagos-builders", "Lagos Builders Guild", "man-4", "https://example.com/lagos-cover.png")
	if !strings.HasSuffix(commHandle, "/lagos-builders") {
		t.Fatalf("expected handle ending in /lagos-builders, got %q", commHandle)
	}
	commOut := Render(commHandle)
	for _, want := range []string{
		"Lagos Builders Guild",
		"by **Ada Lovelace**",
		"![Cover](https://example.com/lagos-cover.png)",
		"[![Avatar](" + croftkit.PresetAvatarURL("man-4") + ")](" + relativeRealmPath + ":" + commHandle + ") Lagos Builders Guild",
	} {
		if !strings.Contains(commOut, want) {
			t.Fatalf("expected %q in community page render:\n%s", want, commOut)
		}
	}

	// 3. Creating a second page (Event) does NOT overwrite the first page.
	evHandle := QuickCreatePage(cross(cur), "event", "demo-day", "Onyx Demo Day", "", "https://example.com/event-cover.png")
	if evHandle == commHandle {
		t.Fatalf("second QuickCreatePage must not overwrite first handle %q", commHandle)
	}
	if !strings.Contains(Render(commHandle), "Lagos Builders Guild") {
		t.Fatalf("first page was unexpectedly overwritten")
	}
	evOut := Render(evHandle)
	// Falls back to owner's Profile avatar (woman-2) when page avatar is empty.
	if !strings.Contains(evOut, "[![Avatar]("+croftkit.PageTypeIconURL("event")+")]("+relativeRealmPath+":"+evHandle+") Onyx Demo Day") {
		t.Fatalf("expected event page to inherit profile avatar:\n%s", evOut)
	}

	// 4. SetPageImagesFor enforces owner/editor permissions.
	testing.SetRealm(testing.NewUserRealm(stranger))
	assertPanics(t, "stranger SetPageImagesFor", func() {
		SetPageImagesFor(cross(cur), evHandle, "man-1", "")
	})
	testing.SetRealm(testing.NewUserRealm(u))
	AddEditor(cross(cur), evHandle, editor)
	testing.SetRealm(testing.NewUserRealm(editor))
	SetPageImagesFor(cross(cur), evHandle, "https://example.com/custom-pfp.png", "https://example.com/new-cover.png")
	evOut2 := Render(evHandle)
	if !strings.Contains(evOut2, "https://example.com/custom-pfp.png") || !strings.Contains(evOut2, "https://example.com/new-cover.png") {
		t.Fatalf("expected updated custom images in render:\n%s", evOut2)
	}

	// 5. Guided onboarding (:start) & landing page ("") render Croft icon & all 10 avatars.
	startOut := Render("start")
	for _, want := range []string{
		croftkit.CroftIconURL,
		"Welcome to Croft",
		"SetProfile",
		"QuickCreatePage",
		"Use Mike", "Use David", "Use Maya", "Use Zara",
	} {
		if !strings.Contains(startOut, want) {
			t.Fatalf("expected %q in :start render", want)
		}
	}

	landingOut := Render("")
	if !strings.Contains(landingOut, "# [![Croft]("+croftkit.CroftIconURL+")]("+relativeRealmPath+") Croft") || !strings.Contains(landingOut, ":start") {
		t.Fatalf("expected Croft icon and :start CTA on landing page:\n%s", landingOut)
	}

	dirOut := Render("dir/community")
	if !strings.Contains(dirOut, "Lagos Builders Guild") || !strings.Contains(dirOut, "by Ada Lovelace") {
		t.Fatalf("expected community page with author display name in :dir/community:\n%s", dirOut)
	}
}
