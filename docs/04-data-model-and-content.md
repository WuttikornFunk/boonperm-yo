# 04 — โครงสร้างข้อมูลและเนื้อหา

## 1. ลำดับชั้นของเนื้อหา

```
Track (สาย)            เช่น core, it-dev, toeic
 └─ World (โลก)        เช่น "พยัญชนะท้าย"
     └─ Stage (ด่าน)   เช่น "-t / -d ท้ายคำ"
         └─ Step (ขั้น) listen-match | word-drill | shadow | dub-boss | quiz | roleplay
             └─ Item   คำ / ประโยค / ข้อสอบ / บทพูดในฉาก
```

## 2. ไฟล์เนื้อหา (JSON)

เก็บไว้ที่ `content/<track>/<world>.json` แล้วตรวจความถูกต้องด้วย Zod ตอนโหลด

```jsonc
// content/core/w1-final-consonants.json
{
  "id": "core.w1",
  "track": "core",
  "title": "โลกที่ 1: พยัญชนะท้าย",
  "titleEn": "Final sounds",
  "order": 1,
  "unlock": { "requires": [] },
  "rewardRank": "speaker",
  "stages": [
    {
      "id": "core.w1.s1",
      "title": "เสียง -t / -d ท้ายคำ",
      "focusPhonemes": ["t", "d"],
      "tip": "คนไทยมักกลืนเสียงท้าย ลองแตะลิ้นที่ปุ่มเหงือกแล้วปล่อยลมเบาๆ",
      "steps": [
        {
          "type": "listen-match",
          "items": [
            { "id": "lm1", "pair": ["bet", "bed"], "answer": "bed" },
            { "id": "lm2", "pair": ["write", "ride"], "answer": "write" }
          ]
        },
        {
          "type": "word-drill",
          "passScore": 75,
          "items": [
            { "id": "wd1", "text": "cat", "th": "แมว" },
            { "id": "wd2", "text": "need", "th": "ต้องการ" }
          ]
        },
        {
          "type": "shadow",
          "passScore": 70,
          "voice": "af_heart",
          "items": [
            { "id": "sh1", "text": "I need to check the code.", "th": "ฉันต้องเช็กโค้ด" }
          ]
        }
      ]
    },
    {
      "id": "core.w1.boss",
      "title": "บอส: พากย์ฉาก",
      "isBoss": true,
      "steps": [
        {
          "type": "dub-boss",
          "engine": "azure",
          "passScore": 75,
          "scene": {
            "source": "youtube",
            "videoId": "XXXXXXXXXXX",
            "role": "B",
            "lines": [
              { "id": "l1", "speaker": "A", "start": 12.4, "end": 14.1, "text": "Did you fix the bug?" },
              { "id": "l2", "speaker": "B", "start": 14.3, "end": 16.0, "text": "Not yet, but I found it." }
            ]
          }
        }
      ]
    }
  ]
}
```

### ประเภทของ Step

| type | ผู้เรียนทำอะไร | ให้คะแนนด้วย |
|---|---|---|
| `listen-match` | ฟังแล้วเลือกคำที่ได้ยิน (คู่เสียงใกล้กัน) | ถูก/ผิด |
| `word-drill` | พูดคำเดี่ยว | scorer (local) |
| `shadow` | ฟังประโยคแล้วพูดตาม | scorer (local) |
| `dub-boss` | พากย์บทของตัวละครหนึ่งในฉาก | scorer (azure) |
| `quiz` | ข้อสอบปรนัย / เติมคำ (ใช้กับสาย TOEIC) | ถูก/ผิด |
| `roleplay` | คุยกับ AI ตามสถานการณ์ | LLM + scorer |

## 3. Zod schema (ย่อ)

```ts
import { z } from 'zod';

const Item = z.object({ id: z.string(), text: z.string().optional(), th: z.string().optional() }).passthrough();

const Step = z.discriminatedUnion('type', [
  z.object({ type: z.literal('listen-match'), items: z.array(z.object({ id: z.string(), pair: z.tuple([z.string(), z.string()]), answer: z.string() })) }),
  z.object({ type: z.literal('word-drill'), passScore: z.number(), items: z.array(Item) }),
  z.object({ type: z.literal('shadow'), passScore: z.number(), voice: z.string().optional(), items: z.array(Item) }),
  z.object({ type: z.literal('dub-boss'), engine: z.enum(['local', 'azure']), passScore: z.number(), scene: z.any() }),
  z.object({ type: z.literal('quiz'), items: z.array(z.any()) }),
  z.object({ type: z.literal('roleplay'), scenario: z.any() }),
]);

export const World = z.object({
  id: z.string(), track: z.string(), title: z.string(), order: z.number(),
  unlock: z.object({ requires: z.array(z.string()) }),
  rewardRank: z.string().optional(),
  stages: z.array(z.object({
    id: z.string(), title: z.string(), isBoss: z.boolean().optional(),
    focusPhonemes: z.array(z.string()).optional(), tip: z.string().optional(),
    steps: z.array(Step),
  })),
});
```

## 4. ข้อมูลความก้าวหน้า (IndexedDB ผ่าน Dexie)

```ts
// src/db.ts
import Dexie, { Table } from 'dexie';

export interface Attempt {
  id?: number;
  itemId: string;           // เช่น "core.w1.s1:wd1"
  stageId: string;
  text: string;
  engine: 'local' | 'azure' | 'webspeech';
  overall: number;
  words: WordScore[];       // จาก AssessmentResult
  audioId?: number;         // อ้างไปตาราง recordings (เก็บเฉพาะที่จำเป็น)
  createdAt: number;
}

export interface StageProgress {
  stageId: string;          // primary key
  bestStars: 0 | 1 | 2 | 3;
  bestScore: number;
  completedAt?: number;
}

export interface Recording {
  id?: number;
  kind: 'baseline' | 'boss' | 'snapshot';
  sceneId?: string;
  blob: Blob;
  createdAt: number;
}

export interface Badge { id: string; earnedAt: number }

export interface WeakSpot {
  key: string;              // เช่น "word:three" หรือ "phoneme:θ"
  misses: number;
  hits: number;
  lastSeen: number;
}

class DB extends Dexie {
  attempts!: Table<Attempt, number>;
  stages!: Table<StageProgress, string>;
  recordings!: Table<Recording, number>;
  badges!: Table<Badge, string>;
  weakSpots!: Table<WeakSpot, string>;
  meta!: Table<{ key: string; value: unknown }, string>;   // streak, rank, settings
  constructor() {
    super('boonpermyo');
    this.version(1).stores({
      attempts: '++id, itemId, stageId, createdAt',
      stages: 'stageId',
      recordings: '++id, kind, sceneId, createdAt',
      badges: 'id',
      weakSpots: 'key, misses, lastSeen',
      meta: 'key',
    });
  }
}
export const db = new DB();
```

**สำรองข้อมูล:** ทำปุ่ม Export/Import เป็นไฟล์ JSON (และ zip ไฟล์เสียง) เพราะถ้าล้างข้อมูลเบราว์เซอร์ ข้อมูลใน IndexedDB จะหายหมด

## 5. วิธีผลิตเนื้อหา (ไม่เสียเงิน)

1. **คัดคำและประโยคจาก Tatoeba** ที่มีเสียงเป้าหมาย เช่น คำที่ลงท้ายด้วย -t/-d โดยเขียนสคริปต์ Node กรองจาก CMUdict
2. **ให้ AI ช่วยร่าง** (คุยกับ Claude/Gemini ในแชตได้ ไม่ต้องเรียก API) โดยใช้ prompt ตัวอย่างนี้:
   ```
   สร้าง word-drill 10 คำ และ shadow 5 ประโยค สำหรับฝึกเสียง /θ/ ของคนไทยระดับ B1
   ธีม: การทำงานสาย IT ออกมาเป็น JSON ตาม schema นี้: <วาง schema>
   ```
3. **ตรวจเอง:** อ่านออกเสียงทุกประโยค ตัดประโยคที่ไม่เป็นธรรมชาติ
4. **รัน `npm run validate-content`** ให้ Zod ตรวจไฟล์ก่อน commit

**ปริมาณเนื้อหาของโลกที่ 1 (MVP):** 4 ด่าน × (listen-match 6 ข้อ + word-drill 8 คำ + shadow 5 ประโยค) + บอส 1 ฉาก (6–10 บรรทัด)
