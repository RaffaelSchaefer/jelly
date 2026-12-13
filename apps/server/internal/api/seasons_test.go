package api_test

import (
	"net/http"
	"slices"
	"strconv"
	"testing"
	"time"

	"github.com/RaffaelSchaefer/jelly/apps/server/internal/store"
)

const equipSantaHatBody = `{"slot":"head","key":"santa-hat","color":"#e5534b"}`

// findStageHead returns what a player wears on the head on the stage and whether it stands there.
func (testFixture *fixture) findStageHead(playerID int64) (string, bool) {
	testFixture.t.Helper()
	for _, player := range testFixture.loadStage().Players {
		if player.ID == playerID {
			return player.Equipped["head"].Key, true
		}
	}
	return "", false
}

func TestSantaHatStartsWithDecemberInBerlin(t *testing.T) {
	testFixture := newFixture(t)
	testFixture.createLAN("advent", time.Date(2026, 11, 30, 20, 0, 0, 0, time.UTC))
	// 23:59:59 on 30 November in Berlin.
	testFixture.clock.Store(time.Date(2026, 11, 30, 22, 59, 59, 0, time.UTC).UnixMilli())
	token := testFixture.registerPlayer("A")
	requireProblem(t, testFixture.callAPI("PUT", "/v1/cosmetics/equipped", token,
		equipSantaHatBody), http.StatusConflict, "cosmetic_locked")
	if slices.Contains(testFixture.loadMe(token).Cosmetics, "santa-hat") {
		t.Fatal("the santa hat is free before December")
	}

	testFixture.clock.Store(time.Date(2026, 11, 30, 23, 0, 0, 0, time.UTC).UnixMilli())
	response := testFixture.callAPI("PUT", "/v1/cosmetics/equipped", token, equipSantaHatBody)
	state := decodeBody[store.PlayerState](t, response)
	if response.status != http.StatusOK || state.Equipped["head"].Key != "santa-hat" {
		t.Fatalf("equip on 1 December: %d %s", response.status, response.body)
	}
	if !slices.Contains(state.Cosmetics, "santa-hat") {
		t.Fatalf("the santa hat is not free in December: %v", state.Cosmetics)
	}
}

func TestSantaHatComesOffWithJanuaryInBerlin(t *testing.T) {
	testFixture := newFixture(t)
	testFixture.createLAN("new-year", time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC))
	// 23:59:59 on 31 December in Berlin.
	testFixture.clock.Store(time.Date(2026, 12, 31, 22, 59, 59, 0, time.UTC).UnixMilli())
	token := testFixture.registerPlayer("A")
	playerID := testFixture.loadMe(token).ID
	response := testFixture.callAPI("PUT", "/v1/cosmetics/equipped", token, equipSantaHatBody)
	if response.status != http.StatusOK {
		t.Fatalf("equip in December: %d %s", response.status, response.body)
	}
	if head, _ := testFixture.findStageHead(playerID); head != "santa-hat" {
		t.Fatalf("stage head in December = %q", head)
	}

	testFixture.clock.Store(time.Date(2026, 12, 31, 23, 0, 0, 0, time.UTC).UnixMilli())
	state := testFixture.loadMe(token)
	if len(state.Equipped) != 0 || slices.Contains(state.Cosmetics, "santa-hat") {
		t.Fatalf("the santa hat stays in January: %+v %v", state.Equipped, state.Cosmetics)
	}
	profile := testFixture.callAPI("GET", "/v1/players/"+strconv.FormatInt(playerID, 10), token, "")
	if len(decodeBody[store.PlayerProfile](t, profile).Equipped) != 0 {
		t.Fatalf("the profile shows the santa hat in January: %s", profile.body)
	}
	head, found := testFixture.findStageHead(playerID)
	if !found || head != "" {
		t.Fatalf("stage head in January = %q, on the stage %v", head, found)
	}
	requireProblem(t, testFixture.callAPI("PUT", "/v1/cosmetics/equipped", token,
		equipSantaHatBody), http.StatusConflict, "cosmetic_locked")

	// The stored choice returns with the next December.
	testFixture.clock.Store(time.Date(2027, 12, 1, 12, 0, 0, 0, time.UTC).UnixMilli())
	if testFixture.loadMe(token).Equipped["head"].Key != "santa-hat" {
		t.Fatal("the santa hat does not return in December")
	}
}

func TestAwardedSantaHatStaysAllYear(t *testing.T) {
	testFixture := newFixture(t)
	testFixture.createLAN("new-year", time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC))
	testFixture.clock.Store(time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC).UnixMilli())
	token := testFixture.registerPlayer("A")
	playerID := testFixture.loadMe(token).ID
	response := testFixture.callAdmin("POST", "/admin/api/awards", `{"player_id":`+
		strconv.FormatInt(playerID, 10)+`,"title":"Wichtel","cosmetic_key":"santa-hat"}`)
	if response.status != http.StatusOK {
		t.Fatalf("award: %d %s", response.status, response.body)
	}
	response = testFixture.callAPI("PUT", "/v1/cosmetics/equipped", token, equipSantaHatBody)
	if decodeBody[store.PlayerState](t, response).Equipped["head"].Key != "santa-hat" {
		t.Fatalf("equip an awarded santa hat in January: %d %s", response.status, response.body)
	}
	if head, _ := testFixture.findStageHead(playerID); head != "santa-hat" {
		t.Fatalf("stage head with an award in January = %q", head)
	}
}
