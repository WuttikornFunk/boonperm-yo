# บุญเพิ่ม Yo — แผนสร้างเว็บฝึกพูดภาษาอังกฤษ (v2: ทำตามทีละขั้น + GitHub)

> v2 เพิ่ม: คู่มือ "สิ่งที่คุณต้องทำ" ทีละขั้น, การใช้ GitHub ครบวงจร, การใช้ Claude Code skills และชุดไฟล์ starter-kit สำหรับคัดลอกไปใส่ repo

## เริ่มอ่านจากตรงนี้ 👇

| ลำดับ | ไฟล์ | ทำไมต้องอ่าน |
|---|---|---|
| 1 | **`13-action-guide.md`** | ⭐ คู่มือหลัก บอกทีละขั้นว่าวันนี้ต้องทำอะไร พิมพ์คำสั่งอะไร |
| 2 | **`12-github-workflow.md`** | ใช้ GitHub แบบมืออาชีพ: Issues, Projects, PR, Actions, Release |
| 3 | **`14-claude-code-skills.md`** | ใช้ agent-skills (`/spec` `/plan` `/build` `/test` `/review` `/ship`) และ caveman ให้ถูกจังหวะ |
| 4 | `starter-kit/` | ไฟล์สำเร็จรูป: CLAUDE.md, CI, template ของ Issue และ PR, สคริปต์สร้าง label/milestone/issue |

## เอกสารอ้างอิงทางเทคนิค (เปิดดูตอนทำส่วนนั้นๆ)

| ไฟล์ | เนื้อหา |
|---|---|
| `01-vision-and-scope.md` | เป้าหมาย ขอบเขต สิ่งที่ยังไม่ทำ |
| `02-architecture-and-stack.md` | สถาปัตยกรรม, stack, adapter pattern |
| `03-free-services-setup.md` | สมัครบริการฟรี + ตั้งค่า Worker |
| `04-data-model-and-content.md` | Schema ของเนื้อหาและ IndexedDB |
| `05-pronunciation-engine.md` | ระบบให้คะแนนการออกเสียง (หัวใจของโปรเจกต์) |
| `06-game-and-progression.md` | ด่าน ดาว แรงก์ เหรียญ การ์ดแชร์ |
| `07-tracks-exam-career.md` | ภาพรวมสาย IT และสาย TOEIC (รายละเอียดอยู่ไฟล์ 15–16) |
| `08-roadmap-sprints.md` | ภาพรวม Sprint และ checklist |
| `09-project-structure.md` | โครงโฟลเดอร์ + ข้อตกลงในการเขียนโค้ด |
| `10-testing-and-metrics.md` | การทดสอบและการวัดผล |
| `11-risks-and-licenses.md` | ความเสี่ยงและลิขสิทธิ์ |
| `15-levels-and-toeic-curriculum.md` | ระบบ 4 ระดับ + หลักสูตร TOEIC (เป้า ≥ 650) |
| `16-career-tracks.md` | สายอาชีพ: IT, บริการ/การบิน/โรงแรม, ธุรกิจ, วิศวกร, ครู |

## ภาพรวมวิธีทำงาน

```
 GitHub Issue (งาน 1 ชิ้น)          ← สร้างจากสคริปต์ หรือจาก checklist ไฟล์ 08
      │
      ▼
 branch: feat/12-phoneme-align      ← 1 issue = 1 branch
      │
      ▼
 Claude Code + agent-skills         ← /plan → /test → /build
      │
      ▼
 Pull Request ("Closes #12")        ← GitHub Actions รัน test, Cloudflare สร้าง preview URL
      │
      ▼
 ทดสอบบนมือถือ + /review             ← รีวิวตัวเองแบบ senior
      │
      ▼
 Squash merge → main → deploy อัตโนมัติ → issue ปิดเอง → การ์ดบน board ย้ายไป Done
```

## Timeline

| Sprint | ช่วง | Milestone บน GitHub |
|---|---|---|
| 0 | 8–10 ธ.ค. | `Sprint 0 · Setup` |
| 1 | 11–24 ธ.ค. | `Sprint 1 · Scoring PoC` ⭐ |
| 2 | 25–31 ธ.ค. | `Sprint 2 · Map & Progress` |
| 3 | 1–7 ม.ค. | `Sprint 3 · World 1 & Boss` |
| 4 | 8–14 ม.ค. | `Sprint 4 · Growth & Share` |
| 5 | 15–21 ม.ค. | `Sprint 5 · Azure & AI` |
| 6 | 22 ม.ค.–4 ก.พ. | `Sprint 6 · IT Track` |
| 7 | 5–25 ก.พ. | `Sprint 7 · TOEIC Track` |

## หลักการ 6 ข้อ

1. พิสูจน์ส่วนที่ยากที่สุด (การให้คะแนน) ก่อนทำส่วนอื่น
2. ใช้เองทุกวันตั้งแต่ Sprint 1
3. บริการภายนอกทุกตัวต้องอยู่หลัง adapter
4. เนื้อหาแยกจากโค้ด (JSON)
5. รางวัลมาจากคุณภาพการพูด
6. **ไม่ push ตรงเข้า `main`** ทุกอย่างต้องผ่าน PR
