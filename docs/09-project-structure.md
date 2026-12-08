# 09 — โครงสร้างโปรเจกต์และวิธีทำงาน

## 1. โครงโฟลเดอร์

```
boonperm-yo/
├─ .github/                      # ISSUE_TEMPLATE, pull_request_template.md, workflows/ci.yml, deploy-api.yml, dependabot.yml
├─ CLAUDE.md                     # กฎของโปรเจกต์สำหรับ Claude Code (จาก starter-kit)
├─ content/                      # เนื้อหาทั้งหมด (JSON) แยกจากโค้ด
│  ├─ core/
│  │  ├─ w0-intro.json
│  │  └─ w1-final-consonants.json
│  ├─ it-dev/
│  ├─ toeic/
│  ├─ ranks.json
│  ├─ badges.json
│  └─ lexicon-extra.json         # คำอ่านที่ไม่มีใน CMUdict
├─ public/
│  └─ data/cmudict.json
├─ scripts/
│  ├─ build-cmudict.ts           # cmudict.dict → JSON
│  ├─ pick-sentences.ts          # กรองประโยคจาก Tatoeba ตามเสียงที่ต้องการ
│  └─ validate-content.ts        # ตรวจไฟล์เนื้อหาด้วย Zod
├─ src/
│  ├─ app/                       # router, layout
│  ├─ pages/                     # MapPage, StagePage, ResultPage, MePage, GlowUpPage, SettingsPage
│  ├─ components/
│  │  ├─ steps/                  # ListenMatch, WordDrill, Shadow, DubBoss, Quiz, Roleplay
│  │  ├─ WordHighlight.tsx
│  │  ├─ Recorder.tsx
│  │  ├─ DubPlayer.tsx
│  │  └─ ShareCard.tsx
│  ├─ game/
│  │  ├─ config.ts               # เกณฑ์ดาว ค่าต่างๆ
│  │  ├─ stars.ts
│  │  ├─ unlock.ts
│  │  ├─ badges.ts               # rule engine
│  │  ├─ streak.ts
│  │  └─ review.ts               # เลือกคำทวนจาก weakSpots
│  ├─ services/
│  │  ├─ scoring/
│  │  │  ├─ types.ts
│  │  │  ├─ local/               # phoneme scorer
│  │  │  │  ├─ g2p.ts            # CMUdict + ARPAbet→IPA
│  │  │  │  ├─ align.ts          # Needleman–Wunsch
│  │  │  │  ├─ score.ts
│  │  │  │  └─ feedback-th.ts    # ตารางคู่เสียงที่คนไทยพลาดบ่อย
│  │  │  ├─ azure.ts
│  │  │  └─ webspeech.ts
│  │  ├─ tts/                    # kokoro.ts, webspeech.ts
│  │  ├─ audio/                  # record.ts, resample.ts, vad.ts
│  │  ├─ llm/                    # client.ts
│  │  └─ index.ts                # เลือกว่าจะใช้ engine ไหน
│  ├─ workers/
│  │  └─ ml.worker.ts            # Kokoro + wav2vec2
│  ├─ content/                   # loader + zod schema
│  ├─ db.ts                      # Dexie
│  └─ store.ts                   # Zustand
├─ worker-api/                   # Cloudflare Worker (แยก package)
│  ├─ src/index.ts
│  └─ wrangler.toml
├─ docs/                         # ← เอกสารแผนชุดนี้มาวางไว้ตรงนี้
│  ├─ specs/                     # ผลจาก /spec ของแต่ละ Sprint
│  ├─ decisions/                 # บันทึกการตัดสินใจ (ADR) เช่น 001-scoring-engine.md
│  └─ retro/                     # retro ท้าย Sprint
└─ package.json
```

## 2. คำสั่งที่ใช้บ่อย

```jsonc
// package.json → scripts
{
  "dev": "vite",
  "build": "tsc -b && vite build",
  "test": "vitest",
  "validate-content": "tsx scripts/validate-content.ts",
  "build:cmudict": "tsx scripts/build-cmudict.ts",
  "api:dev": "cd worker-api && wrangler dev",
  "api:deploy": "cd worker-api && wrangler deploy"
}
```

## 3. Git workflow (ทำคนเดียวแต่ยังมีวินัย)

> รายละเอียดเต็มอยู่ในไฟล์ `12-github-workflow.md` และ `13-action-guide.md`

- `main` = ตัวที่ deploy อยู่ ต้องใช้งานได้ตลอด
- แตก branch ตามงาน เช่น `feat/scoring-align` หรือ `content/w1`
- Commit แบบ Conventional Commits: `feat:`, `fix:`, `content:`, `docs:`, `test:`
- Cloudflare Pages สร้าง preview URL ให้ทุก branch → ทดสอบบนมือถือก่อน merge

## 4. ใช้ AI ช่วยเขียนโค้ดอย่างเป็นระบบ

เนื่องจากคุณกำลังเรียนเรื่อง agentic workflow โปรเจกต์นี้ใช้ฝึกได้ดี:

- สร้างไฟล์ `CLAUDE.md` หรือ `AGENTS.md` ที่ root ของ repo บอก AI เรื่อง:
  - stack และโครงสร้างโฟลเดอร์ (คัดลอกจากไฟล์นี้)
  - กฎ: บริการภายนอกต้องผ่าน adapter, เนื้อหาต้องผ่าน `validate-content`, ห้าม commit secret
  - คำสั่ง test/build
- สั่งงาน AI ทีละ task ตาม checklist ใน `08-roadmap-sprints.md` และให้เขียน test ไปพร้อมกันทุกครั้ง
- เก็บ prompt ที่ใช้สร้างเนื้อหาไว้ใน `scripts/prompts/` จะได้ใช้ซ้ำ

## 5. ข้อตกลงในการเขียนโค้ด

- ห้าม import SDK ภายนอกตรงๆ ใน component ให้เรียกผ่าน `services/` เท่านั้น
- ตัวเลขเกณฑ์ทั้งหมดต้องอยู่ใน `game/config.ts`
- ข้อความ UI เป็นภาษาไทย ส่วนเนื้อหาที่ใช้ฝึกเป็นภาษาอังกฤษ
- งานที่ใช้เวลาเกิน 50ms (ML, แปลงเสียง) ต้องทำใน Web Worker
