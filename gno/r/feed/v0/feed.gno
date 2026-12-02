// Package feed is a stateful Croft widget realm for short "now" status updates.
// Each owner keeps up to 50 posts (older posts are deleted automatically on
// Post so the storage-deposit refund goes back to the poster).
//
// Feed never imports the host realm (zero import cycles).
package feed

import (
	"chain/runtime"
	"errors"
	"strconv"
	"strings"
	"time"

	"gno.land/p/moul/txlink/v0"
	"gno.land/p/nt/avl/v0"
	"gno.land/p/nym-croft001/croftkit/v0"
)

const (
	realmPath        = "gno.land/r/nym-croft001/feed/v0"
	MaxPostBytes     = 280
	MaxPostsPerOwner = 50
	MaxRenderPosts   = 5
)

// PostItem is a single status post on an owner's timeline.
type PostItem struct {
	Seq       uint64
	Text      string
	Height    int64
	CreatedAt int64 // block Unix timestamp (seconds)
}

type userFeed struct {
	nextSeq uint64
	posts   avl.Tree // zero-padded seq -> *PostItem
}

var (
	feeds      avl.Tree // owner address string -> *userFeed
	totalPosts int
)

// Stats returns the aggregate number of feed posts published.
func Stats() int {
	return totalPosts
}

// Post publishes a short status update to the caller's default feed (pageID == "").
func Post(cur realm, text string) {
	postPage(cur, "", text)
}

// PostPage publishes a short status update to the caller's page-scoped feed.
// Keeps the latest MaxPostsPerOwner posts per page; older posts are pruned so
// their storage deposit is refunded to the poster.
func PostPage(cur realm, pageID, text string) {
	postPage(cur, pageID, text)
}

func postPage(cur realm, pageID, text string) {
	caller := cur.Previous()
	if !caller.IsUserCall() {
		panic("user EOA call required; realm callers are rejected")
	}
	owner := caller.Address()
	if err := croftkit.ValidatePageID(pageID); err != nil {
		panic("invalid pageID: " + err.Error())
	}

	t := strings.TrimSpace(text)
	if t == "" {
		panic("post cannot be empty")
	}
	if len(t) > MaxPostBytes {
		panic("post exceeds max size of " + strconv.Itoa(MaxPostBytes) + " bytes")
	}
	if err := croftkit.CheckPrintableMultiline(strings.ReplaceAll(t, "\r\n", "\n")); err != nil {
		panic("invalid post: " + err.Error())
	}

	f := getOrCreateFeed(owner, pageID)
	f.nextSeq++
	f.posts.Set(seqKey(f.nextSeq), &PostItem{
		Seq:       f.nextSeq,
		Text:      t,
		Height:    runtime.ChainHeight(),
		CreatedAt: time.Now().Unix(),
	})
	totalPosts++

	// Prune oldest posts beyond MaxPostsPerOwner (refund goes to poster).
	for f.posts.Size() > MaxPostsPerOwner {
		oldestKey, _ := f.posts.GetByIndex(0)
		f.posts.Remove(oldestKey)
	}
}

// PostCount returns the number of stored posts for owner's default feed.
func PostCount(owner address) int {
	return PostCountPage(owner, "")
}

// PostCountPage returns the number of stored posts for (owner, pageID).
func PostCountPage(owner address, pageID string) int {
	f := getFeed(owner, pageID)
	if f == nil {
		return 0
	}
	return f.posts.Size()
}

// Render renders a standalone view of owner's feed at /r/.../feed/v0:<owner>[/<pageID>].
func Render(path string) string {
	p := strings.TrimSpace(path)
	if p == "" {
		return "# Croft Feed\n\nShort on-chain 'now' updates. Pass `:<owner_address>` to view a feed."
	}
	ownerStr := p
	pageID := ""
	if idx := strings.IndexByte(p, '/'); idx >= 0 {
		ownerStr = p[:idx]
		pageID = p[idx+1:]
	}
	owner := address(ownerStr)
	if !owner.IsValid() {
		return "# Invalid address\n\n`" + croftkit.SanitizeInline(p) + "` is not a valid Gno address."
	}
	return (adapter{}).Render(croftkit.RenderCtx{Owner: owner, PageID: pageID})
}

// Widget returns the croftkit.Widget adapter for registration in the host realm
// or in Mode B standalone realms.
func Widget() croftkit.Widget {
	return adapter{}
}

type adapter struct{}

func (adapter) Kind() string { return "feed" }

func (adapter) Describe() string {
	return "On-chain X-style timeline (latest 5 posts, max 280 bytes each)"
}

func (adapter) ValidateCfg(cfg string) error {
	if strings.TrimSpace(cfg) != "" {
		return errors.New("feed widget takes no configuration")
	}
	return nil
}

func (adapter) Render(ctx croftkit.RenderCtx) string {
	pid := strings.TrimSpace(ctx.PageID)
	var sb strings.Builder
	sb.WriteString("### Timeline\n\n")

	var postURL string
	if pid == "" {
		postURL = txlink.Realm(realmPath).NewLink("Post").URL()
	} else {
		postURL = txlink.Realm(realmPath).NewLink("PostPage").AddArgs("pageID", pid).URL()
	}
	btnVariant := croftkit.PrimaryButtonVariant(ctx.ButtonStyle)
	if ctx.ButtonStyle == "" {
		btnVariant = "outline"
	}
	sb.WriteString(`<gno-button href="`)
	sb.WriteString(postURL)
	sb.WriteString(`" label="✍️ Post to timeline" variant="`)
	sb.WriteString(btnVariant)
	sb.WriteString(`" />`)
	sb.WriteString("\n\n")

	f := getFeed(ctx.Owner, pid)
	if f == nil || f.posts.Size() == 0 {
		sb.WriteString("_No posts on this timeline yet._\n")
		return sb.String()
	}

	author := strings.TrimSpace(ctx.Handle)
	if author == "" {
		author = shortAddr(ctx.Owner.String())
	} else {
		author = croftkit.SanitizeInline(author)
	}

	shown := 0
	f.posts.ReverseIterate("", "", func(_ string, val any) bool {
		if shown >= MaxRenderPosts {
			return true
		}
		p := val.(*PostItem)
		shown++
		ts := formatTimestamp(p.CreatedAt)
		if ctx.CardStyle == croftkit.CardStyleCompact {
			sb.WriteString("**@")
			sb.WriteString(author)
			sb.WriteString("** — ")
			sb.WriteString(croftkit.SanitizeBlock(p.Text))
			sb.WriteString(" _(")
			sb.WriteString(ts)
			sb.WriteString(")_\n\n")
			return false
		}
		sb.WriteString("<gno-frame>\n\n")
		sb.WriteString("**@")
		sb.WriteString(author)
		sb.WriteString("**\n\n")
		sb.WriteString(croftkit.SanitizeBlock(p.Text))
		sb.WriteString("\n\n_")
		sb.WriteString(ts)
		sb.WriteString("_\n\n")
		sb.WriteString("</gno-frame>\n\n")
		return false
	})
	return sb.String()
}

func formatTimestamp(unixSec int64) string {
	if unixSec <= 0 {
		return "On-chain"
	}
	return time.Unix(unixSec, 0).UTC().Format("Jan 2, 2006 · 15:04 UTC")
}

func shortAddr(s string) string {
	if len(s) <= 12 {
		return s
	}
	return s[:8] + "…" + s[len(s)-4:]
}

// --- Internal helpers ---

func getFeed(owner address, pageID string) *userFeed {
	v := feeds.Get(croftkit.ScopeKey(owner, pageID))
	if v == nil {
		return nil
	}
	return v.(*userFeed)
}

func getOrCreateFeed(owner address, pageID string) *userFeed {
	if f := getFeed(owner, pageID); f != nil {
		return f
	}
	f := &userFeed{}
	feeds.Set(croftkit.ScopeKey(owner, pageID), f)
	return f
}

func seqKey(seq uint64) string {
	s := strconv.FormatUint(seq, 10)
	if len(s) >= 16 {
		return s
	}
	return strings.Repeat("0", 16-len(s)) + s
}
