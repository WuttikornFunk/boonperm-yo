# 13 — คู่มือลงมือทำ: สิ่งที่คุณต้องทำทีละขั้น

> สัญลักษณ์: 🧑 = คุณทำเอง · 🤖 = สั่ง Claude Code · ⌨️ = พิมพ์ใน terminal · 🌐 = ทำบนเว็บ
> ใช้ terminal บน Windows: แนะนำ **Git Bash** หรือ **PowerShell** (คำสั่งในไฟล์นี้เขียนแบบ bash)

---

# ภาค A — เตรียมเครื่องมือ (ครั้งเดียว ประมาณ 1–2 ชั่วโมง)

## A1. ตรวจเครื่องมือในเครื่อง ⌨️

```bash
node -v        # ต้อง ≥ 20 (แนะนำ 22 LTS)
npm -v
git --version
gh --version   # ถ้าไม่มี: winget install --id GitHub.cli
claude --version
```

ตั้งค่า git ครั้งแรก (ถ้ายังไม่เคย):
```bash
git config --global user.name "Wuttikorn Chantawiset"
git config --global user.email "<อีเมลที่ใช้กับ GitHub>"
git config --global init.defaultBranch main
git config --global pull.rebase true
```

ล็อกอิน `gh` และขอสิทธิ์ใช้ Projects ด้วย:
```bash
gh auth login                 # เลือก GitHub.com → HTTPS → Login with browser
gh auth refresh -s project    # เพิ่มสิทธิ์สำหรับ gh project
gh auth status
```

## A2. ตัดสินใจเรื่อง repo 🧑🌐

- [ ] สมัคร **GitHub Student Developer Pack** (education.github.com) ด้วยอีเมล @g.swu.ac.th → ได้ GitHub Pro (ใช้ branch protection กับ private repo ได้) และอาจได้ Copilot ฟรี (อนุมัติอาจใช้เวลาหลายวัน ระหว่างรอทำขั้นต่อไปได้เลย)
- [ ] ตัดสินใจ: **private** (ถ้าได้ Pack แล้ว) หรือ **public** (เป็น portfolio)

## A3. ติดตั้ง skills ใน Claude Code 🤖

เปิด Claude Code ที่ไหนก็ได้ แล้วพิมพ์:
```text
/plugin marketplace add addyosmani/agent-skills
/plugin install agent-skills@addy-agent-skills
/plugin marketplace add JuliusBrussee/caveman
/plugin install caveman@caveman
```

## A4. สมัครบริการฟรีที่ต้องใช้ตอนนี้ 🌐

- [ ] Cloudflare (ไม่ต้องใช้บัตร)
- [ ] (ยังไม่ต้องสมัคร Azure, Gemini, Groq จนถึง Sprint 5)

---

# ภาค B — Sprint 0: สร้าง repo และระบบงาน (8–10 ธ.ค.)

## B1. สร้างโปรเจกต์ ⌨️

```bash
cd ~/Projects                       # โฟลเดอร์ที่คุณเก็บโปรเจกต์
npm create vite@latest boonperm-yo -- --template react-ts
cd boonperm-yo
npm install
npm run dev                          # เปิด http://localhost:5173 ดูว่าขึ้นหน้า Vite
```
กด `Ctrl+C` เพื่อหยุด

## B2. ใส่เอกสารและ starter-kit 🧑

1. แตกไฟล์ zip แผนนี้
2. คัดลอกไฟล์ `.md` ทั้งหมด (00–14) ไปไว้ที่ `boonperm-yo/docs/`
3. คัดลอกของใน `starter-kit/` ไปไว้ที่ **root** ของ `boonperm-yo/`:
   ```
   boonperm-yo/
   ├─ .github/            ← จาก starter-kit/.github
   ├─ scripts/setup-github.sh
   ├─ scripts/create-sprint-issues.sh
   ├─ CLAUDE.md
   ├─ .gitignore          ← รวมกับของ Vite (ดูข้อ B3)
   └─ docs/
   ```

## B3. ตรวจ `.gitignore` 🧑

เปิดไฟล์ `.gitignore` ที่ Vite สร้างให้ แล้วเพิ่มบรรทัดจาก `starter-kit/gitignore-additions.txt` ต่อท้าย (เพื่อกัน `.env`, `.dev.vars`, ไฟล์เสียง, โมเดล)

## B4. สร้าง repo บน GitHub และ push ครั้งแรก ⌨️

```bash
git init
git add .
git commit -m "chore: bootstrap vite react-ts with docs and github templates"
gh repo create boonperm-yo --private --source=. --remote=origin --push
# ถ้าเลือก public: เปลี่ยน --private เป็น --public
```

> Commit แรกเป็นข้อยกเว้นเดียวที่เข้า `main` ตรงๆ หลังจากนี้ทุกอย่างต้องผ่าน PR

## B5. สร้าง labels, milestones, project board ⌨️

```bash
bash scripts/setup-github.sh
```

สคริปต์นี้จะ:
- ลบ label ตั้งต้นที่ไม่ใช้ แล้วสร้าง label ตามไฟล์ 12
- สร้าง milestone Sprint 0–7 พร้อมวันครบกำหนด
- สร้าง Project ชื่อ "บุญเพิ่ม Yo" แล้วพิมพ์เลข project ออกมา **จดเลขนี้ไว้**

## B6. ตั้งค่า Project board 🌐

ที่ github.com → โปรไฟล์ → Projects → บุญเพิ่ม Yo:
1. View 1 → เปลี่ยน layout เป็น **Board** แล้วจัดกลุ่มตาม `Status`
2. ⚙️ Settings → Status field → แก้ตัวเลือกเป็น: `Backlog`, `Todo`, `In Progress`, `In Review`, `Done`
3. เพิ่ม field `Estimate` (Number)
4. ⋯ → **Workflows** → เปิด:
   - *Auto-add to project*: filter `repo:<username>/boonperm-yo is:issue,pr`
   - *Item closed* → Done
   - *Pull request merged* → Done
   - *Pull request opened* → In Review (ถ้ามีให้เลือก)
5. ที่หน้า repo → แท็บ Projects → Link project "บุญเพิ่ม Yo"

## B7. สร้าง issue ของ Sprint 0 และ 1 ⌨️

```bash
bash scripts/create-sprint-issues.sh
```

จะได้ issue ประมาณ 16 ใบ พร้อม label และ milestone แล้ว Auto-add จะนำเข้า board ให้เอง จากนั้นไปลากใบของ Sprint 0 มาไว้ที่ `Todo`

## B8. ตั้งค่า repo 🌐

Settings → General:
- Pull Requests: ✅ **Allow squash merging** (ตั้งเป็นค่าเริ่มต้น "Pull request title"), ❌ ปิด merge commit, ❌ ปิด rebase merging
- ✅ **Automatically delete head branches**
- ✅ Always suggest updating pull request branches

Settings → Code security:
- ✅ Dependabot alerts, ✅ Dependabot security updates
- ✅ Secret scanning (ถ้ามีให้เลือก)

## B9. เชื่อม Cloudflare Pages 🌐

Cloudflare → Workers & Pages → Create → Pages → **Connect to Git** → เลือก `boonperm-yo`
- Framework preset: `Vite`, Build command: `npm run build`, Output: `dist`
- Environment variables (Production + Preview): `NODE_VERSION = 22`
- Save and Deploy → ได้ `https://boonperm-yo.pages.dev`

หลังจากนี้ทุก PR จะได้ **preview URL** ที่ Cloudflare คอมเมนต์ไว้ใน PR ให้

## B10. งานแรกผ่าน PR (ฝึก flow ให้ครบ 1 รอบ) ⌨️🤖

ทำ issue "chore: add CI workflow and tooling" (สร้างไว้แล้วในข้อ B7):

```bash
gh issue list --milestone "Sprint 0 · Setup"
git switch -c chore/<เลข>-tooling
```

🤖 ใน Claude Code (ที่โฟลเดอร์ `boonperm-yo`):
```text
อ่าน CLAUDE.md และ docs/09-project-structure.md
ทำ issue #<เลข>: ติดตั้ง vitest, tsx, zod, dexie, zustand, react-router-dom, tailwind
เพิ่ม npm scripts: "typecheck": "tsc -b", "test": "vitest", "test:ci": "vitest run --passWithNoTests",
"validate-content": (ตอนนี้ให้เป็น placeholder ที่ exit 0)
สร้างโครงโฟลเดอร์ว่างตาม docs/09 (ใส่ .gitkeep)
อธิบายเป็นภาษาไทยว่าทำอะไรไปบ้าง
```

⌨️ ตรวจแล้ว commit:
```bash
npm run typecheck && npm run test:ci
git add .
git commit -m "chore: add tooling, scripts and folder structure"
git push -u origin HEAD
gh pr create --fill --body "Closes #<เลข>"
```

🌐 เปิด PR บน GitHub ดู:
- ✅ GitHub Actions `ci` ผ่าน (เขียว)
- ✅ Cloudflare คอมเมนต์ preview URL → เปิดบนมือถือดู

🤖 `/review` → แก้ตามที่ควรแก้ → push ซ้ำ

⌨️ merge:
```bash
gh pr merge --squash --delete-branch
git switch main && git pull
```

ดู board: การ์ดย้ายไป Done เองหรือเปล่า

## B11. เปิด Branch protection (หลัง CI รันครั้งแรกแล้ว) 🌐

Settings → Rules → Rulesets → New branch ruleset:
- Name: `protect-main` · Enforcement: Active · Target: Default branch
- ✅ Restrict deletions · ✅ Block force pushes
- ✅ Require a pull request before merging (Required approvals = 0 เพราะทำคนเดียว)
- ✅ Require status checks to pass → Add check → `ci`

> ถ้าใช้ private repo ด้วยบัญชี Free จะเปิดไม่ได้ ให้ข้ามข้อนี้ไป แล้วใช้วินัยแทน

## B12. Worker API (โครงเปล่า) ⌨️

ทำเป็น issue แยกตามขั้นตอนเดิม (branch → PR):
```bash
npm create cloudflare@latest worker-api -- --type=hello-world --ts --git=false --deploy=false
```
🤖 `เพิ่ม endpoint /api/health ที่ตอบ {"ok":true} พร้อม CORS ตาม docs/03`

Deploy ครั้งแรกด้วยมือ: `cd worker-api && npx wrangler login && npx wrangler deploy`

ตั้งค่าให้ deploy อัตโนมัติ: 🌐 Cloudflare → My Profile → API Tokens → Create → template "Edit Cloudflare Workers" → คัดลอก token แล้วใส่ใน GitHub:
```bash
gh secret set CLOUDFLARE_API_TOKEN       # วาง token
gh secret set CLOUDFLARE_ACCOUNT_ID      # ดูได้จาก dashboard Cloudflare
```
แล้วเปิดใช้ `.github/workflows/deploy-api.yml` (อยู่ใน starter-kit แล้ว)

## B13. ปิด Sprint 0 ⌨️

```bash
git switch main && git pull
git tag -a v0.0.1 -m "Sprint 0: setup"
git push origin v0.0.1
gh release create v0.0.1 --generate-notes --title "v0.0.1 · Setup"
```

**✅ Sprint 0 เสร็จเมื่อ:** เปิด `boonperm-yo.pages.dev` จากมือถือได้, CI เขียว, board ใช้งานได้, Worker ตอบ `/api/health`

---

# ภาค C — วงจรทำงานรายวัน (ใช้ทุก Sprint)

## C1. เริ่มวัน (5 นาที)

```bash
git switch main && git pull
gh issue list --assignee @me --milestone "Sprint 1 · Scoring PoC"
```
🧑 เลือก **1 issue** จาก `Todo` แล้วลากไป `In Progress` และ assign ให้ตัวเอง:
```bash
gh issue edit <เลข> --add-assignee @me
gh issue develop <เลข> --checkout --name feat/<เลข>-<ชื่อสั้น>
```
(`gh issue develop` สร้าง branch ที่ผูกกับ issue ให้เลย และเห็นลิงก์บนหน้า issue)

## C2. ทำงาน (45–60 นาที)

🤖 ลำดับคำสั่งใน Claude Code สำหรับงานที่เป็น logic:
```text
1) gh issue view <เลข> แล้วสรุปให้ฟังว่าต้องทำอะไร acceptance criteria คืออะไร
2) /test เขียน test ตาม acceptance criteria ก่อน
3) /build implement ให้ test ผ่าน ทำทีละชิ้นเล็ก อธิบายภาษาไทย
```
สำหรับงาน UI:
```text
/build ทำหน้า <...> ตาม docs/06 แล้วรัน dev server ให้ฉันเปิดดู
```

🧑 **คุณต้องทำเองเสมอ:**
- อ่านโค้ดที่ได้ทุกบรรทัด ถ้าไม่เข้าใจให้ถาม "อธิบายบรรทัด X–Y"
- รัน `npm run dev` แล้วลองใช้จริงด้วยตัวเอง
- commit เป็นช่วงๆ ด้วยข้อความ conventional

```bash
npm run typecheck && npm run test:ci && npm run validate-content
git add -p                     # เลือก add ทีละส่วน ช่วยให้รู้ว่าเปลี่ยนอะไรไป
git commit -m "feat(scoring): ..."
```

## C3. เปิด PR (10 นาที)

```bash
git push -u origin HEAD
gh pr create --fill --assignee @me
```
แก้ PR body ให้ครบตาม template (มี `Closes #<เลข>`)

🌐 รอ CI เขียว → เปิด preview URL บนมือถือ → ลองใช้งานจริง

🤖 `/review` (หรือ `/agent-skills:review`) → แก้ข้อที่เป็นระดับ Critical → push

## C4. Merge

```bash
gh pr merge --squash --delete-branch
git switch main && git pull
```

## C5. ฝึกพูดในเว็บ (10 นาที) 🧑 ← **ห้ามข้าม**

เปิดเว็บ production แล้วฝึกจริง ถ้าเจออะไรน่ารำคาญให้สร้าง issue ทันที:
```bash
gh issue create --title "bug: เสียงไมค์เบามากบนมือถือ" --label "type:bug,area:audio" --milestone "Sprint 1 · Scoring PoC"
```

## C6. เลิกงาน (2 นาที)

ถ้างานยังไม่เสร็จ: commit แบบ `wip:` แล้ว push ขึ้น branch (ไม่ต้องเปิด PR) และเขียนคอมเมนต์ใน issue ว่าค้างอยู่ตรงไหน:
```bash
gh issue comment <เลข> --body "ค้าง: alignment ใช้ได้แล้ว เหลือ case คำที่ไม่มีใน CMUdict"
```

---

# ภาค D — ต้นและท้าย Sprint

## D1. ต้น Sprint (วางแผน 30–45 นาที)

1. 🤖 `/spec Sprint <N> ตาม docs/08 และไฟล์ที่เกี่ยวข้อง → docs/specs/sprint-<N>.md`
2. 🧑 อ่านแล้วแก้ spec ให้ตรงใจ
3. 🤖 `/plan แตก spec เป็นงาน ≤ 3 ชม. แล้วสร้างเป็น GitHub issues ด้วย gh ใส่ label, milestone "Sprint <N> · ..." และ checklist ของ acceptance criteria`
4. 🧑 ตรวจ issue ที่สร้าง ใส่ Estimate ย้ายงานที่จะทำในรอบนี้ไป `Todo`
5. commit spec ผ่าน PR `docs: add sprint <N> spec`

## D2. ท้าย Sprint (รีวิว 30 นาที)

1. 🌐 ดู Milestone ได้กี่ % งานที่ไม่เสร็จให้ย้ายไป milestone ถัดไป
2. 🧑 รัน checklist ในไฟล์ 10 (ทดสอบด้วยมือ + `npm run eval:scoring` ถ้ามี)
3. 🧑 เขียน retro ลง `docs/retro/sprint-<N>.md`: อะไรดี / อะไรติด / จะเปลี่ยนอะไร / สถิติการฝึกพูดของตัวเอง
4. ⌨️ ออก release (`v0.N.0`) ตามไฟล์ 12 ข้อ 7
5. 🌐 ปิด milestone

---

# ภาค E — สิ่งที่ต้องทำในแต่ละ Sprint (ภาพรวมสำหรับคุณ)

## Sprint 1 · Scoring PoC (11–24 ธ.ค.) ⭐

| # | งาน (issue) | คุณต้องทำ / ตัดสินใจ |
|---|---|---|
| 1 | spike: ทดลองโหลด Kokoro ใน Worker | ฟังว่าเสียงไหนชอบ เลือกเสียงหลัก 2 เสียง |
| 2 | feat(audio): recorder + resample 16kHz | ทดสอบไมค์บนคอมและมือถือของตัวเอง |
| 3 | spike: โหลด wav2vec2 phoneme ใน Worker | **จดสัญลักษณ์ IPA ที่โมเดลส่งออกมาจริง** |
| 4 | feat(scoring): build-cmudict + ARPAbet→IPA | ตรวจตารางให้ตรงกับข้อ 3 |
| 5 | feat(scoring): alignment (TDD) | อ่าน test แล้วเข้าใจ algorithm (ถามได้ไม่จำกัด) |
| 6 | feat(scoring): score + feedback-th | ทบทวนคำแนะนำภาษาไทยของแต่ละเสียง |
| 7 | feat(ui): practice page + word highlight | ลองใช้ 10 ประโยคทุกวัน |
| 8 | feat(audio): trim silence | — |
| 9 | test: golden set 30 ประโยค + eval script | **อัดเสียงตัวเอง 60 ไฟล์** (พูดถูก 30 + จงใจผิด 30) |
| 10 | 🚦 decision: local vs Azure | **ตัดสินใจจากตัวเลข** แล้วจดลง `docs/decisions/001-scoring-engine.md` |

## Sprint 2 · Map & Progress
- คุณ: วาดแผนที่คร่าวๆ บนกระดาษ (ลำดับด่าน, หน้าตาประมาณไหน)
- คุณ: ตัดสินใจเกณฑ์ดาวเบื้องต้นจากผลการทดสอบใน Sprint 1

## Sprint 3 · World 1 & Boss
- คุณ: **ตรวจเนื้อหาทุกประโยค** ด้วยการอ่านออกเสียงเอง
- คุณ: หาคลิป YouTube สำหรับฉากบอส 2 ฉาก (ใช้จริง 1 + สำรอง 1) และจดเวลาของแต่ละบรรทัด
- คุณ: อัดเสียงพากย์ baseline (โลกที่ 0)

## Sprint 4 · Growth & Share
- คุณ: ตั้งชื่อแรงก์และเหรียญเอง (สนุกและเป็นตัวเองกว่า)
- คุณ: ลองแชร์การ์ดลง IG/Facebook จริง 1 ครั้ง

## Sprint 5 · Azure & AI
- คุณ: สมัคร Azure for Students / Gemini / Groq (ไฟล์ 03)
- คุณ: ใส่ secret ด้วย `wrangler secret put` (**ห้ามให้ Claude เห็นหรือพิมพ์ key ให้**)

## Sprint 6–7 · IT & TOEIC
- คุณ: จดสถานการณ์จริงจากที่ฝึกงาน (ไม่ใช้ข้อมูลของบริษัท) เป็นไอเดียบทพูดสาย IT
- คุณ: ทำ placement test ของตัวเอง แล้วตั้งเป้าคะแนน

---

# ภาค F — เมื่อติดปัญหา

| อาการ | ทำอะไร |
|---|---|
| CI แดง | `gh run view --log-failed` แล้วสั่ง 🤖 "อ่าน log นี้แล้วแก้" |
| merge conflict | `git switch <branch> && git pull --rebase origin main` แก้ไฟล์ที่ชนกัน → `git add .` → `git rebase --continue` → `git push --force-with-lease` |
| commit ผิด branch | `git switch -c <branch-ใหม่>` (ย้ายงานไป branch ใหม่) แล้ว `git switch main && git reset --hard origin/main` |
| เผลอ commit secret | **ยกเลิก (revoke) key ทันที** → ออก key ใหม่ → แล้วค่อยลบออกจากประวัติ git |
| งานใหญ่เกิน 1 วัน | แตกเป็น issue ย่อย แล้วผูกเป็น sub-issue ของงานใหญ่ |
| ไม่เข้าใจโค้ดที่ AI เขียน | **หยุด อย่า merge** ถามจนเข้าใจ หรือสั่ง `/code-simplify` |
| หมดไฟ หรือไม่มีเวลา | ทำแค่ C5 (ฝึกพูด 10 นาที) ต่อไปเรื่อยๆ งานโค้ดหยุดได้ แต่นิสัยฝึกพูดไม่ควรหยุด |
