package croftkit

import (
	"errors"
	"strings"
)

// Public asset URLs served directly from the public Croft repository (zero server cost).
const (
	AssetBaseURL = "https://raw.githubusercontent.com/deyoungjohn/croft/main/assets"

	// CroftIconURL renders the white Croft mark inside a dark rounded badge so it
	// stays crisp in both gnoweb Light mode and Dark mode.
	CroftIconURL      = AssetBaseURL + "/icons/croft-icon.svg"
	CroftIconBlackURL = AssetBaseURL + "/icons/croft-black.svg"
	CroftIconWhiteURL = AssetBaseURL + "/icons/croft-white.svg"

	DefaultAvatarURL = AssetBaseURL + "/avatars/default.png"
	MaxDisplayChars  = 48
)

// MaleAvatarPresets returns the 5 built-in male avatar preset IDs.
func MaleAvatarPresets() []string {
	return []string{"man-1", "man-2", "man-3", "man-4", "man-5"}
}

// FemaleAvatarPresets returns the 5 built-in female avatar preset IDs.
func FemaleAvatarPresets() []string {
	return []string{"woman-1", "woman-2", "woman-3", "woman-4", "woman-5"}
}

// AvatarPresets returns all 10 built-in avatar preset IDs (5 male + 5 female).
func AvatarPresets() []string {
	return []string{
		"man-1", "man-2", "man-3", "man-4", "man-5",
		"woman-1", "woman-2", "woman-3", "woman-4", "woman-5",
	}
}

// IsAvatarPreset reports whether id is a built-in avatar preset key
// ("default", "man-1".."man-5", or "woman-1".."woman-5").
func IsAvatarPreset(id string) bool {
	switch strings.ToLower(strings.TrimSpace(id)) {
	case "default",
		"man-1", "man-2", "man-3", "man-4", "man-5",
		"woman-1", "woman-2", "woman-3", "woman-4", "woman-5":
		return true
	default:
		return false
	}
}

// PresetAvatarURL returns the hosted PNG URL for a valid built-in avatar preset,
// or "" if id is not a recognized preset.
func PresetAvatarURL(id string) string {
	key := strings.ToLower(strings.TrimSpace(id))
	if !IsAvatarPreset(key) {
		return ""
	}
	return AssetBaseURL + "/avatars/" + key + ".png"
}

// ResolveAvatarURL resolves a user-supplied avatar input to a safe https:// URL.
// Accepted inputs:
//   - "" (returns "", nil)
//   - built-in preset ID ("default", "man-1".."man-5", "woman-1".."woman-5")
//   - custom validated https:// image URL (rejects javascript:, data:, http://)
func ResolveAvatarURL(input string) (string, error) {
	s := strings.TrimSpace(input)
	if s == "" {
		return "", nil
	}
	if err := CheckPrintableSingleLine(s); err != nil {
		return "", errors.New("avatar: " + err.Error())
	}
	if u := PresetAvatarURL(s); u != "" {
		return u, nil
	}
	if _, err := ValidateHTTPSURL(s); err != nil {
		return "", errors.New("avatar must be a preset (man-1..5, woman-1..5, default) or a valid https:// URL")
	}
	return s, nil
}

// ValidateCoverURL validates an optional page cover image URL ("" or https://).
func ValidateCoverURL(input string) (string, error) {
	s := strings.TrimSpace(input)
	if s == "" {
		return "", nil
	}
	if err := CheckPrintableSingleLine(s); err != nil {
		return "", errors.New("cover image: " + err.Error())
	}
	if _, err := ValidateHTTPSURL(s); err != nil {
		return "", errors.New("cover image: " + err.Error())
	}
	return s, nil
}
