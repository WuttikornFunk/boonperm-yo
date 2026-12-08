# 12 — ใช้ GitHub แบบมืออาชีพกับโปรเจกต์นี้

ไฟล์นี้อธิบายว่าเราจะใช้ฟีเจอร์ไหนของ GitHub ทำอะไร และทำไม ส่วนขั้นตอนที่ต้องพิมพ์จริงอยู่ในไฟล์ 13

## 1. แผนผังฟีเจอร์ GitHub ที่ใช้

| ฟีเจอร์ | ใช้ทำอะไรในโปรเจกต์ | ทักษะที่ได้ (ใช้ในงานจริง) |
|---|---|---|
| **Issues** | งาน 1 ชิ้น = 1 issue (ฟีเจอร์ บั๊ก เนื้อหา) | แตกงาน เขียนเกณฑ์รับงาน (acceptance criteria) |
| **Issue templates** | ฟอร์มสร้าง issue ที่มีหัวข้อครบทุกครั้ง | ทำให้ทีมเขียน issue เป็นมาตรฐานเดียวกัน |
| **Labels** | แยกประเภท (`type:`) ส่วนของระบบ (`area:`) ความสำคัญ (`priority:`) | กรองและจัดลำดับงาน |
| **Milestones** | 1 Sprint = 1 milestone มีวันครบกำหนด | วางแผนเป็นรอบ ดูความคืบหน้าเป็น % |
| **Projects (board)** | Kanban: Backlog → Todo → In Progress → In Review → Done | บริหารงานแบบ Agile |
| **Branches** | 1 issue = 1 branch | ทำงานแยกกันโดยไม่พัง `main` |
| **Pull Requests** | ทุกการเปลี่ยนแปลงเข้า `main` ผ่าน PR | Code review, เขียน PR description |
| **PR template** | checklist ก่อน merge | Definition of Done |
| **GitHub Actions** | CI: typecheck + test + validate-content ทุก PR และ deploy Worker | CI/CD |
| **Branch protection / Rulesets** | บังคับให้ CI ผ่านก่อน merge และห้าม push ตรงเข้า `main` | ป้องกันโค้ดพังขึ้น production |
| **Dependabot** | เปิด PR อัปเดต dependency ให้อัตโนมัติ | ดูแลความปลอดภัยของ dependency |
| **Secrets** | เก็บ `CLOUDFLARE_API_TOKEN` สำหรับ Actions | จัดการ secret อย่างปลอดภัย |
| **Releases + Tags** | ปิด Sprint = ออก release `v0.1.0`, `v0.2.0`… | Semantic versioning + changelog |
| **`gh` CLI** | สร้าง issue, PR, milestone จาก terminal | ทำงานเร็วขึ้น ทำเป็นสคริปต์อัตโนมัติได้ |
| **Copilot (ถ้าได้สิทธิ์นักศึกษา)** | ช่วยเติมโค้ดใน VS Code, สรุป PR | เครื่องมือ AI ใน IDE |

## 2. เรื่องสิทธิ์: Private repo กับ Branch protection

- บัญชี GitHub Free: **branch protection/rulesets ใช้กับ private repo ไม่ได้** (ใช้ได้เฉพาะ public repo)
- ทางเลือก:
  1. **สมัคร GitHub Student Developer Pack** ด้วยอีเมลมหาวิทยาลัย → ได้ GitHub Pro ฟรี (ใช้ branch protection กับ private repo ได้) และเท่าที่ทราบได้ Copilot ฟรีสำหรับนักศึกษาด้วย ควรเช็กเงื่อนไขล่าสุดที่ education.github.com ← **แนะนำ**
  2. ทำ repo เป็น **public**: ใช้ฟีเจอร์ได้ครบ และเป็น portfolio ด้วย แต่ห้ามมี secret ใน repo เด็ดขาด (ซึ่งไม่ควรมีอยู่แล้ว)
  3. ใช้ private แบบไม่มี protection: อาศัยวินัยตัวเอง + CI เตือน
- ถ้าเลือกข้อ 2 หรือวันหลังเปลี่ยนเป็น public ให้ตรวจก่อนว่าไม่มีไฟล์เสียงหรือคลิปที่ติดลิขสิทธิ์อยู่ใน repo

## 3. กติกาการตั้งชื่อ

### Branch
```
<type>/<issue-number>-<สั้นๆ>
feat/12-phoneme-align
fix/31-recorder-safari
content/40-world1-stage2
chore/3-ci-setup
docs/5-update-roadmap
```

### Commit (Conventional Commits)
```
feat(scoring): add Needleman-Wunsch phoneme alignment
fix(audio): resample to 16kHz on Safari
content(w1): add stage 2 final -k/-g
test(scoring): cover deletion at word end
chore(ci): cache npm in workflow
docs: update sprint 1 checklist
```
`type(scope): ข้อความภาษาอังกฤษ รูปกริยาปัจจุบัน ไม่ต้องมีจุดท้าย`

### PR title
ใช้รูปแบบเดียวกับ commit เพราะตอน squash merge ชื่อ PR จะกลายเป็น commit message บน `main`

### PR body
ต้องมี `Closes #12` เพื่อให้ issue ปิดเองเมื่อ merge

## 4. Labels ที่ใช้

| กลุ่ม | Label | สี |
|---|---|---|
| ประเภท | `type:feature` `type:bug` `type:content` `type:chore` `type:docs` `type:spike` | ฟ้า / แดง / เขียว / เทา / ม่วง / เหลือง |
| ส่วนของระบบ | `area:scoring` `area:audio` `area:tts` `area:game` `area:ui` `area:data` `area:api` `area:infra` | โทนเดียวกัน |
| ความสำคัญ | `priority:high` `priority:medium` `priority:low` | แดง / ส้ม / เทา |
| สถานะพิเศษ | `blocked` `good-first-task` | |

`type:spike` = งานทดลองหรือค้นคว้าที่มีกรอบเวลา (time-boxed) เช่น "ลองโมเดล phoneme ตัวที่ 2 ภายใน 3 ชั่วโมง"

สร้างทั้งหมดได้ด้วย `starter-kit/scripts/setup-github.sh`

## 5. Project board

คอลัมน์ (field `Status`):

```
Backlog → Todo (Sprint นี้) → In Progress → In Review (มี PR) → Done
```

field เพิ่มเติมที่แนะนำ:
- `Sprint`: ใช้ field ชนิด Iteration ตั้งรอบละ 1 สัปดาห์ หรือใช้ milestone แทนก็ได้
- `Estimate`: เป็นชั่วโมง (1, 2, 3, 5, 8) ถ้างานไหนเกิน 8 ชั่วโมงให้แตกย่อย
- View: `Board` (ใช้ทำงานทุกวัน), `Table by Sprint` (ใช้วางแผน), `Roadmap` (ดูภาพรวม)

Workflow อัตโนมัติ (Projects → ⋯ → Workflows):
- Item added → Status = Backlog
- Pull request opened → In Review
- Item closed / PR merged → Done
- Auto-add: issue ใหม่จาก repo `boonperm-yo` → เข้า board อัตโนมัติ

## 6. CI/CD

```
PR เปิดหรืออัปเดต ──► GitHub Actions: ci.yml
                        ├─ npm ci
                        ├─ typecheck (tsc)
                        ├─ test (vitest run)
                        └─ validate-content
                   ──► Cloudflare Pages: สร้าง preview URL แล้วคอมเมนต์ใน PR อัตโนมัติ

merge เข้า main ──► Cloudflare Pages: deploy production
                ──► Actions: deploy-api.yml (ถ้ามีไฟล์ใน worker-api/ เปลี่ยน) → wrangler deploy
```

**Required status check:** ตั้งให้ job `ci` ต้องผ่านก่อน merge ได้ (ทำใน rulesets หลังจาก CI รันครั้งแรกแล้ว เพราะชื่อ check จะขึ้นให้เลือกหลังรันครั้งแรก)

## 7. Release ทุกสิ้น Sprint

```bash
git switch main && git pull
git tag -a v0.1.0 -m "Sprint 1: scoring PoC"
git push origin v0.1.0
gh release create v0.1.0 --generate-notes --title "v0.1.0 · Scoring PoC"
```

`--generate-notes` จะดึงชื่อ PR ที่ merge ในรอบนั้นมาเขียน changelog ให้ นี่คือเหตุผลที่ต้องตั้งชื่อ PR ให้ดี

| Version | หลัง Sprint |
|---|---|
| v0.0.1 | 0 |
| v0.1.0 | 1 |
| v0.2.0 | 2 |
| … | … |
| v1.0.0 | เมื่อครบ MVP (โลกที่ 1–2 + การเติบโต) |

## 8. สิ่งที่ห้ามขึ้น GitHub เด็ดขาด

- `.env*`, `.dev.vars` (secret ของ wrangler), API key ทุกชนิด
- ไฟล์เสียงหรือวิดีโอที่ติดลิขสิทธิ์
- ไฟล์โมเดล ML (โหลดจาก Hugging Face ตอนใช้งาน)
- เสียงที่อัดของตัวเอง ยกเว้นชุด golden test ซึ่งให้เก็บใน **Git LFS** หรือนอก repo

ถ้าเผลอ push secret ขึ้นไป: **ยกเลิก (revoke) key นั้นทันทีที่ผู้ให้บริการ** แล้วค่อยลบออกจากประวัติ git การลบจากประวัติอย่างเดียวไม่พอ
