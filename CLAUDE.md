# CLAUDE.md — บุญเพิ่ม Yo

English pronunciation practice web app (personal use, budget 0). Owner is a Thai CS student learning to work like a senior engineer.

## Communication
- Explain in **Thai**, step by step, with reasons. Code, identifiers, commit messages and PR titles in English.
- Before large changes: show the plan and wait for approval.
- If unsure about a requirement, ask instead of guessing.

## Read first
- `docs/00-README.md` (index), `docs/13-action-guide.md` (workflow)
- Domain: `docs/05-pronunciation-engine.md` (scoring), `docs/04-data-model-and-content.md` (schemas), `docs/06-game-and-progression.md`
- Specs per sprint: `docs/specs/`, decisions: `docs/decisions/`

## Stack
React + Vite + TypeScript · Tailwind · Zustand · React Router · Dexie (IndexedDB) · Zod · Vitest
ML in browser: `@huggingface/transformers` (wav2vec2 phoneme), `kokoro-js` (TTS) — always inside a Web Worker
API: Cloudflare Worker in `worker-api/` · Hosting: Cloudflare Pages

## Commands
- `npm run dev` · `npm run build` · `npm run typecheck`
- `npm run test:ci` (all tests once) · `npm test` (watch)
- `npm run validate-content` (Zod check of `content/**/*.json`)
- `cd worker-api && npx wrangler dev`

## Rules (must follow)
1. **Never commit to `main`.** One issue = one branch `<type>/<issue#>-<slug>`. Work through PRs with `Closes #<n>`.
2. Conventional Commits: `feat|fix|test|content|chore|docs|refactor(scope): message`.
3. External services only via adapters in `src/services/**` (scoring, tts, llm, stt). Components never import SDKs directly.
4. Thresholds/constants live in `src/game/config.ts`.
5. Work > 50 ms (ML, audio processing) runs in `src/workers/`.
6. Logic changes need tests first (TDD) — especially `src/services/scoring/local/*` and `src/game/*`.
7. Content is data: add/edit JSON in `content/`, then run `validate-content`.
8. **Secrets:** never read, print, or write API keys. Keys live in `wrangler secret` / GitHub Secrets only. Never commit `.env*` or `.dev.vars`.
9. No copyrighted test material (ETS/TOEIC questions, textbook text, downloaded film clips) in the repo.
10. Keep PRs small (~100–300 lines). If a task grows, propose splitting into sub-issues.
11. Before saying "done": typecheck + tests + validate-content pass, and explain how the owner can verify it manually.

## Git / GitHub
- Use `gh` for issues and PRs. Show the command before `git push`, `gh pr merge`, or closing issues — wait for approval.
- PR body follows `.github/pull_request_template.md`.

## Skills
- agent-skills lifecycle: `/spec` → `/plan` → `/test` → `/build` → `/review` → `/ship`.
- caveman: OFF for learning new topics, specs, reviews, and Thai lesson content.
