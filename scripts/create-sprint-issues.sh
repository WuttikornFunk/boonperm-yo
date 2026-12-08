#!/usr/bin/env bash
# บุญเพิ่ม Yo — create issues for Sprint 0 and Sprint 1.
# Run once from the repo root:  bash scripts/create-sprint-issues.sh
set -euo pipefail

S0="Sprint 0 · Setup"
S1="Sprint 1 · Scoring PoC"

issue() { # title labels milestone body
  local url
  url=$(gh issue create --title "$1" --label "$2" --milestone "$3" --body "$4")
  echo "  ✓ $url"
}

echo "== Sprint 0 =="
issue "chore: add tooling, scripts and folder structure" "type:chore,area:infra,priority:high" "$S0" \
"Install vitest, tsx, zod, dexie, zustand, react-router-dom, tailwind.
Add npm scripts: typecheck, test, test:ci, validate-content (placeholder).
Create folder skeleton per docs/09.

**Acceptance criteria**
- [ ] \`npm run typecheck\` and \`npm run test:ci\` pass locally and in CI
- [ ] Folder structure matches docs/09 (empty dirs keep .gitkeep)
- [ ] Merged via PR with green \`ci\` check"

issue "chore: connect Cloudflare Pages with preview deployments" "type:chore,area:infra,priority:high" "$S0" \
"Connect repo to Cloudflare Pages (docs/13 §B9).

**Acceptance criteria**
- [ ] https://boonperm-yo.pages.dev serves the app
- [ ] A PR receives a preview URL comment
- [ ] NODE_VERSION=22 set for Production and Preview"

issue "chore(api): scaffold worker-api with /api/health and auto deploy" "type:chore,area:api" "$S0" \
"Create worker-api (docs/03 §2, docs/13 §B12).

**Acceptance criteria**
- [ ] GET /api/health → {\"ok\":true} with CORS for pages.dev
- [ ] CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID set as GitHub secrets
- [ ] deploy-api workflow deploys on merge when worker-api/** changes"

issue "chore: enable ruleset protect-main and repo settings" "type:chore,area:infra" "$S0" \
"Squash-only merge, auto-delete branches, Dependabot, ruleset requiring PR + ci check (docs/13 §B8, §B11).

**Acceptance criteria**
- [ ] Direct push to main is rejected (or documented why not possible on Free private)
- [ ] Merging requires green ci"

echo "== Sprint 1 =="
issue "spike(tts): run Kokoro in a Web Worker" "type:spike,area:tts,priority:high" "$S1" \
"Time-box: 3h. Load kokoro-js (q8, wasm) in src/workers/ml.worker.ts via comlink. Button plays a sentence.

**Acceptance criteria**
- [ ] Loading progress shown; second load uses cache
- [ ] Pick 2 default voices and record choice in docs/decisions/
- [ ] TtsEngine adapter interface created (docs/02 §3)"

issue "feat(audio): recorder with 16 kHz mono resampling" "type:feature,area:audio,priority:high" "$S1" \
"MediaRecorder → decode → OfflineAudioContext 16 kHz mono Float32Array (docs/05 §2.3).

**Acceptance criteria**
- [ ] Start/stop recording, max 15 s
- [ ] Playback of own recording
- [ ] Unit test for resample length math
- [ ] Mic permission denied → Thai help message"

issue "spike(scoring): run wav2vec2 phoneme model in browser" "type:spike,area:scoring,priority:high" "$S1" \
"Time-box: 4h. Load robg/speako-phoneme-recognizer (q8, wasm) in worker. Feed Kokoro audio of known sentences.

**Acceptance criteria**
- [ ] Raw IPA output visible on a debug page
- [ ] List of actual output symbols saved to docs/decisions/002-phoneme-symbols.md
- [ ] Model size + load time + inference time recorded"

issue "feat(scoring): CMUdict build script and ARPAbet→IPA mapping" "type:feature,area:scoring" "$S1" \
"scripts/build-cmudict.ts → public/data/cmudict.json. g2p.ts with mapping matching model symbols (docs/05 §2.2).

**Acceptance criteria**
- [ ] Tests: multi-pronunciation words, stress digits stripped, unknown word → lexicon-extra fallback
- [ ] Mapping covers all 39 ARPAbet phones"

issue "feat(scoring): phoneme alignment (Needleman–Wunsch) with TDD" "type:feature,area:scoring,priority:high" "$S1" \
"src/services/scoring/local/align.ts (docs/05 §2.6). Write tests first.

**Acceptance criteria**
- [ ] Tests: identical, final deletion, substitution, insertion, empty input
- [ ] Near-phone pairs cost 0.5 (configurable)
- [ ] Output keeps word boundaries"

issue "feat(scoring): word/sentence scoring and Thai feedback" "type:feature,area:scoring" "$S1" \
"score.ts + feedback-th.ts → AssessmentResult (docs/02 §3, docs/05 §2.7).

**Acceptance criteria**
- [ ] overall = 0.8·accuracy + 0.2·completeness (weights in config)
- [ ] Thai tips for θ ð v ɹ ʃ and dropped final consonants
- [ ] Unit tests for scoring math"

issue "feat(ui): practice page with per-word highlight" "type:feature,area:ui,priority:high" "$S1" \
"Listen → record → score → coloured words; tap word for tip + replay (docs/05 §5).

**Acceptance criteria**
- [ ] Result in ≤ 3 s after model is loaded (desktop)
- [ ] Green ≥85, yellow 60–84, red <60
- [ ] Works on Chrome Android via preview URL"

issue "feat(audio): trim leading/trailing silence" "type:feature,area:audio" "$S1" \
"RMS-based VAD on 20 ms frames (docs/05 §2.4).

**Acceptance criteria**
- [ ] Unit test with synthetic silence + tone
- [ ] Threshold in config"

issue "test(scoring): golden set and eval script" "type:feature,area:scoring" "$S1" \
"30 sentences × (correct, deliberate error). Audio kept OUT of git (tests/golden/audio/ is ignored). manifest.json committed. npm run eval:scoring (docs/10 §2).

**Acceptance criteria**
- [ ] Report: mean gap, recall on error words, false-alarm rate, latency
- [ ] Results table saved in docs/decisions/001-scoring-engine.md"

issue "decision: local scoring engine vs Azure" "type:docs,area:scoring,priority:high" "$S1" \
"Use eval results to decide (docs/08 Sprint 1 gate).

**Acceptance criteria**
- [ ] docs/decisions/001-scoring-engine.md: context, options, numbers, decision, consequences
- [ ] Roadmap updated if Azure moves earlier"

echo
echo "Done. Move Sprint 0 items to Todo on the board."
