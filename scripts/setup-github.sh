#!/usr/bin/env bash
# บุญเพิ่ม Yo — create labels, milestones and the project board.
# Run from the repo root after `gh repo create`:  bash scripts/setup-github.sh
# Requires: gh CLI logged in (`gh auth login` + `gh auth refresh -s project`)
set -euo pipefail

REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
OWNER=${REPO%%/*}
echo "Repo: $REPO"

echo "== Removing unused default labels =="
for l in "documentation" "duplicate" "enhancement" "good first issue" "help wanted" "invalid" "question" "wontfix"; do
  gh label delete "$l" --yes 2>/dev/null || true
done

echo "== Creating labels =="
mk() { gh label create "$1" --color "$2" --description "$3" --force >/dev/null && echo "  ✓ $1"; }
mk "type:feature"   "1D76DB" "New functionality"
mk "type:bug"       "D73A4A" "Something is broken"
mk "type:content"   "0E8A16" "Lesson content (JSON)"
mk "type:chore"     "BFBFBF" "Tooling, config, deps"
mk "type:docs"      "8250DF" "Documentation"
mk "type:spike"     "FBCA04" "Time-boxed experiment"
mk "area:scoring"   "C5DEF5" "Pronunciation scoring"
mk "area:audio"     "C5DEF5" "Recording / resampling / VAD"
mk "area:tts"       "C5DEF5" "Text-to-speech"
mk "area:game"      "C5DEF5" "Stages, stars, ranks, badges"
mk "area:ui"        "C5DEF5" "Pages and components"
mk "area:data"      "C5DEF5" "IndexedDB / schemas"
mk "area:content"   "C5DEF5" "Content pipeline"
mk "area:api"       "C5DEF5" "Cloudflare Worker"
mk "area:infra"     "C5DEF5" "CI/CD, hosting"
mk "priority:high"  "B60205" "Do first"
mk "priority:medium" "D93F0B" "Normal"
mk "priority:low"   "E4E669" "Nice to have"
mk "blocked"        "000000" "Waiting on something"
mk "good-first-task" "7057FF" "Small and well defined"

echo "== Creating milestones =="
ms() { # title due(YYYY-MM-DD) description
  if gh api "repos/$REPO/milestones?state=all" --jq '.[].title' | grep -Fxq "$1"; then
    echo "  • exists: $1"
  else
    gh api "repos/$REPO/milestones" -f title="$1" -f due_on="$2T16:59:59Z" -f description="$3" >/dev/null
    echo "  ✓ $1"
  fi
}
ms "Sprint 0 · Setup"           "2026-12-10" "Repo, CI, Cloudflare Pages, Worker health"
ms "Sprint 1 · Scoring PoC"     "2026-12-24" "Listen → speak → per-word score (docs/05)"
ms "Sprint 2 · Map & Progress"  "2026-12-31" "World map, stage player, Dexie"
ms "Sprint 3 · World 1 & Boss"  "2027-01-07" "World 1 content + dub boss"
ms "Sprint 4 · Growth & Share"  "2027-01-14" "Ranks, badges, Glow Up, share card"
ms "Sprint 5 · Azure & AI"      "2027-01-21" "Azure boss scoring + roleplay"
ms "Sprint 6 · IT Track"        "2027-02-04" "IT/Developer track"
ms "Sprint 7 · TOEIC Track"     "2027-02-25" "TOEIC placement, Part 2/5, mini mock"

echo "== Creating project board =="
if gh project list --owner "@me" --format json --jq '.projects[].title' 2>/dev/null | grep -Fxq "บุญเพิ่ม Yo"; then
  NUM=$(gh project list --owner "@me" --format json --jq '.projects[] | select(.title=="บุญเพิ่ม Yo") | .number')
  echo "  • exists: #$NUM"
else
  NUM=$(gh project create --owner "@me" --title "บุญเพิ่ม Yo" --format json --jq .number)
  echo "  ✓ created project #$NUM"
fi
gh project link "$NUM" --owner "$OWNER" --repo "${REPO#*/}" 2>/dev/null \
  && echo "  ✓ linked to $REPO" \
  || echo "  ! link manually: repo → Projects tab → Link a project"

echo
echo "Done. Project number: $NUM"
echo "Next: configure Board view + Workflows in the browser (docs/13 §B6)"
