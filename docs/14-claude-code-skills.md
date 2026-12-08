# 14 — ใช้ Claude Code + Skills ให้เป็นแบบ senior

## 1. ติดตั้ง (ทำครั้งเดียว ใน Claude Code)

```text
/plugin marketplace add addyosmani/agent-skills
/plugin install agent-skills@addy-agent-skills

/plugin marketplace add JuliusBrussee/caveman
/plugin install caveman@caveman
```

ตรวจว่าติดตั้งแล้ว: `/plugin` → แท็บ Installed

> ถ้าคำสั่ง `/review` ไปชนกับคำสั่งในตัวของ Claude Code ให้ใช้ชื่อเต็ม `/agent-skills:review`

## 2. Lifecycle ของ agent-skills และจังหวะที่ใช้

```
DEFINE → PLAN → BUILD → VERIFY → REVIEW → SHIP
/spec    /plan   /build  /test    /review  /ship
```

| คำสั่ง | ใช้เมื่อ | ตัวอย่าง prompt |
|---|---|---|
| `/spec` | **ต้น Sprint** หรือฟีเจอร์ใหญ่ | `/spec Sprint 1 scoring PoC ตาม docs/05-pronunciation-engine.md และ docs/08 (Sprint 1) เขียน spec ลง docs/specs/sprint-1.md` |
| `/plan` | หลังได้ spec | `/plan แตก docs/specs/sprint-1.md เป็นงานย่อยไม่เกิน 3 ชม.ต่องาน แต่ละงานมี acceptance criteria และ dependency ออกมาเป็นรายการที่แปลงเป็น GitHub issue ได้` |
| `/test` | **ก่อนเขียนโค้ด logic** | `/test เขียน test ของ src/services/scoring/local/align.ts ตาม issue #12 ก่อน ยังไม่ต้อง implement` |
| `/build` | ลงมือทำ 1 issue | `/build implement issue #12 ให้ test ที่เขียนไว้ผ่านทั้งหมด ทำทีละชิ้นเล็ก` |
| `/webperf` | โหลดโมเดลช้า, หน้ากระตุก | `/webperf วัดเวลาโหลดโมเดลและเวลาให้คะแนนต่อประโยค แล้วเสนอวิธีปรับ` |
| `/code-simplify` | โค้ดเริ่มรก | `/code-simplify src/components/steps/` |
| `/review` | **ก่อน merge ทุก PR** | `/review PR นี้ (git diff main...HEAD) ตามกฎใน CLAUDE.md` |
| `/ship` | ปิด Sprint | `/ship เตรียม release v0.1.0 ตรวจ checklist ใน docs/10` |

Skill ที่ทำงานอัตโนมัติเมื่อเนื้องานตรงกัน (ไม่ต้องสั่งเอง): frontend-ui-engineering (งาน UI), debugging-and-error-recovery (เจอบั๊ก), browser-testing-with-devtools (ทดสอบในเบราว์เซอร์), api-and-interface-design (ออกแบบ adapter)

## 3. Caveman: เปิด/ปิดให้ถูกจังหวะ

```text
/caveman          เปิดโหมดตอบสั้น (~65% token น้อยลง)
/caveman-lite     สั้นลงพอประมาณ ไวยากรณ์ยังครบ
"stop caveman"    ปิด (หรือเปิด session ใหม่)
/caveman-compress CLAUDE.md   บีบอัดไฟล์ที่ต้องโหลดทุก session
/caveman-stats    ดูว่าประหยัด token ไปเท่าไหร่
```

| สถานการณ์ | caveman |
|---|---|
| เรียนเรื่องใหม่ (Sprint 1: audio, ML, alignment) | ❌ อยากได้คำอธิบายเต็ม |
| `/spec`, `/plan`, `/review` | ❌ ต้องการเหตุผลครบ |
| สร้างเนื้อหาบทเรียน (ข้อความภาษาไทยในบทเรียน) | ❌ ห้ามเปิด เนื้อหาจะห้วนตาม |
| `/build` งานที่เข้าใจแล้ว (UI, แก้บั๊กเล็กๆ, refactor) | ✅ |
| ถามคำถามสั้นๆ ระหว่างเขียนโค้ด | ✅ หรือ `/caveman-lite` |

**หมายเหตุ:** caveman เพิ่ม token ขาเข้าประมาณ 1–1.5k ต่อรอบ ถ้าคุยแค่ 2–3 รอบอาจไม่ได้ประหยัดจริง คุ้มเมื่อ session ยาว

## 4. CLAUDE.md คือสมองของโปรเจกต์

- วาง `starter-kit/CLAUDE.md` ไว้ที่ root ของ repo
- บอก Claude ให้: อ่าน `docs/` ก่อนทำงาน, ทำตามกฎ adapter, ห้ามแตะ `main`, อธิบายเป็นภาษาไทย, ทุกงานต้องอ้างอิง issue number
- อัปเดต CLAUDE.md ทุกครั้งที่ตัดสินใจเรื่องสำคัญ เช่น เปลี่ยนโมเดลหรือเปลี่ยนเกณฑ์คะแนน (ทำเป็น PR `docs:`)

## 5. ใช้ Claude Code ร่วมกับ `gh`

Claude Code สั่ง `gh` ได้โดยตรง เช่น:

```text
อ่าน issue #12 ด้วย gh issue view 12 แล้วสร้าง branch feat/12-phoneme-align ให้
```

```text
สร้าง PR ด้วย gh pr create ใส่ title แบบ conventional commit body ตาม .github/pull_request_template.md และใส่ Closes #12
```

```text
แปลงผลจาก /plan เป็น GitHub issues ด้วย gh issue create ใส่ label และ milestone "Sprint 1 · Scoring PoC" ให้ครบ
```

⚠️ **ตรวจก่อนอนุมัติทุกครั้ง** เมื่อ Claude จะรัน `git push`, `gh pr merge` หรือ `gh issue close` อย่าตั้งให้อนุมัติอัตโนมัติสำหรับคำสั่งพวกนี้

## 6. Skill เฉพาะโปรเจกต์ (ทำใน Sprint 3)

สร้าง `.claude/skills/boonpermyo-content/SKILL.md` ใน repo ให้รู้จัก:
- schema ในไฟล์ 04 + คำสั่ง `npm run validate-content`
- ตารางคู่เสียงที่คนไทยพลาดบ่อยในไฟล์ 05
- กฎลิขสิทธิ์ในไฟล์ 11 (ห้ามคัดลอกข้อสอบ ETS, ใช้ประโยค Tatoeba ต้องใส่เครดิต)
- ระดับภาษา B1 และธีมตามสาย

แล้วสั่งได้เลย: `สร้าง stage ใหม่ใน world 2 สำหรับเสียง ð ธีม IT stand-up`
