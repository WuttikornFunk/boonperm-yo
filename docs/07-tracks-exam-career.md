# 07 — สายเฉพาะทาง: สายสอบและสายอาชีพ

> **อัปเดต 18 ธ.ค. 2026:** ระบบ 4 ระดับ (Practitioner → Expert) และหลักสูตร TOEIC ฉบับละเอียดอยู่ที่ไฟล์ **15** ส่วนสายอาชีพอยู่ที่ไฟล์ **16** ไฟล์นี้เก็บไว้เป็นภาพรวมและ schema พื้นฐาน

## 1. หลักการ

- ใช้ engine เดียวกันทั้งหมด (ด่าน ดาว แรงก์ ให้คะแนน) ต่างกันแค่ไฟล์เนื้อหาใน `content/<track>/`
- ปลดล็อกสายเฉพาะทางเมื่อผ่าน **โลกที่ 2 ของแกนกลาง**
- แต่ละสายมีชุดแรงก์และเหรียญของตัวเอง

## 2. สายอาชีพ IT / Developer (ทำก่อน — Sprint 6)

**ทำไมทำสายนี้ก่อน:** เราใช้จริงได้ทันทีตอนฝึกงาน และรู้เองว่าเนื้อหาถูกหรือผิด

| โลก | สถานการณ์ | ตัวอย่างประโยค | บอส |
|---|---|---|---|
| IT-1 Tech Words | อ่านศัพท์เทคนิคให้ถูก | deploy, cache, queue, Kubernetes, SQL, GUI, API | รัวศัพท์ 20 คำ ภายใน 60 วินาที |
| IT-2 Daily Stand-up | รายงานงานประจำวัน | "Yesterday I finished the login API. Today I'll write tests. No blockers." | stand-up 60 วินาทีกับ AI Scrum Master |
| IT-3 Explain a Bug | อธิบายปัญหาและวิธีแก้ | "The request times out because the query isn't indexed." | อธิบาย bug ให้ AI tech lead ที่ถามกลับ |
| IT-4 Demo & Q&A | นำเสนอผลงาน | "Let me walk you through the workflow." | demo 2 นาที + ตอบคำถาม 3 ข้อ |
| IT-5 Interview | สัมภาษณ์งาน | "Tell me about a project you're proud of." | สัมภาษณ์จำลองกับ AI HR |

**คลังศัพท์ IT:** ศัพท์ที่คนไทยมักอ่านผิด เช่น *cache* (/kæʃ/ ไม่ใช่ "แคช-ชี่"), *queue*, *suite*, *GUI*, *nginx*, *SQL* (sequel / S-Q-L), *data*, *router* ให้ใส่คำอ่านใน `lexicon-extra.json`

## 3. สายสอบ TOEIC (Sprint 7)

### โครงสร้างข้อสอบจริง (Listening & Reading)

| Part | ประเภท | จำนวนข้อ |
|---|---|---|
| 1 | Photographs | 6 |
| 2 | Question–Response | 25 |
| 3 | Conversations | 39 |
| 4 | Talks | 30 |
| 5 | Incomplete Sentences | 30 |
| 6 | Text Completion | 16 |
| 7 | Reading Comprehension | 54 |
| | **รวม 200 ข้อ ประมาณ 2 ชั่วโมง คะแนนเต็ม 990** | |

> ควรตรวจรูปแบบข้อสอบล่าสุดจากเว็บไซต์ ETS อีกครั้งก่อนผลิตเนื้อหา

### ลำดับในสายนี้

1. **Placement mini-test** (40 ข้อ คละ part) → ประมาณคะแนนตั้งต้น
2. **ตั้งเป้า** 550 / 650 / 750 / 850
3. **โลกตาม Part:** สอนเทคนิค → แบบฝึก 10–20 ข้อ → สรุปจุดพลาด
4. **บอส = Mini mock** (ครึ่งชุด 100 ข้อ จับเวลา 1 ชั่วโมง)
5. **Final boss = Full mock** (200 ข้อ 2 ชั่วโมง)
6. **เลื่อนแรงก์** เมื่อ mock ได้ถึงเป้าติดกัน 2 ครั้ง → ได้การ์ด "TOEIC ___ Ready"

### การประมาณคะแนน

- ใช้การแปลงคร่าวๆ จากสัดส่วนข้อที่ถูกในแต่ละฝั่ง (Listening/Reading) ไปเป็นช่วงคะแนน 5–495
- **ต้องแสดงคำเตือนว่าเป็นค่าประมาณ** ไม่ใช่คะแนนทางการ

### Schema ข้อสอบ (step `quiz`)

```jsonc
{
  "id": "toeic.p5.q001",
  "part": 5,
  "stem": "The report must be submitted ------- Friday.",
  "choices": ["by", "until", "within", "since"],
  "answer": 0,
  "explainTh": "by = ไม่เกิน (deadline) / until = ต่อเนื่องจนถึง",
  "tags": ["preposition", "time"]
}
```

Part 1–4 ต้องมีเสียง → สร้างด้วย Kokoro หลายเสียง (US/UK ชาย/หญิง) ให้คล้ายข้อสอบจริง ซึ่งใช้หลายสำเนียง

### ⚠️ ลิขสิทธิ์

**ห้ามคัดลอกข้อสอบ ETS หรือหนังสือติวลงในเว็บ** ให้แต่งเองตามรูปแบบ (ใช้ AI ช่วยร่าง แล้วตรวจเอง) ใช้เรียนเองก็ควรทำแบบนี้ไว้ตั้งแต่แรก วันหลังจะขายจะได้ไม่ต้องรื้อทำใหม่

## 4. สายอื่นในอนาคต (แค่บันทึกไว้)

| สาย | โลกตัวอย่าง |
|---|---|
| ครู | คำสั่งในห้องเรียน → อธิบายบทเรียน → ชมและแก้คำผิด → คุยกับผู้ปกครอง → บอส: สอนนักเรียน AI |
| วิศวกร | ศัพท์และหน่วยวัด → รายงานความคืบหน้า → ความปลอดภัยหน้างาน → นำเสนอ |
| โรงแรม/บริการ | ต้อนรับ → รับเรื่องร้องเรียน → แนะนำสถานที่ |
| IELTS Speaking | Part 1 / 2 / 3 + AI ประเมินตามเกณฑ์ (ประมาณการ) |

## 5. ด่าน roleplay (ใช้ LLM)

```jsonc
{
  "type": "roleplay",
  "scenario": {
    "aiRole": "Scrum master at a software company",
    "userRole": "Junior developer",
    "goal": "Give a daily stand-up update: yesterday, today, blockers",
    "maxTurns": 6,
    "level": "B1",
    "rubric": ["covers all 3 parts", "uses past/future tense correctly", "clear pronunciation"]
  }
}
```

**ลำดับการทำงานในแต่ละตา:**
1. ผู้เรียนพูด
2. STT (Whisper) แปลงเป็นข้อความ และ scorer ให้คะแนนออกเสียง
3. ส่งข้อความไปให้ LLM ตอบตามบทบาท
4. Kokoro อ่านคำตอบของ AI ให้ฟัง

ตอนจบ LLM ให้ feedback ตาม rubric เป็นภาษาไทย 3 ข้อ

**System prompt (ย่อ):**
```
You are {aiRole}. The learner is {userRole}, English level {level}.
Keep replies under 2 sentences, natural spoken English.
Do not correct grammar during the conversation.
After {maxTurns} turns, output JSON: {"rubric": [...scores 1-5], "feedbackTh": ["...","...","..."]}
```
