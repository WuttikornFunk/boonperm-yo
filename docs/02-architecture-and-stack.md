# 02 — สถาปัตยกรรมและเทคโนโลยี

## 1. ภาพรวม

```
┌───────────────────────── เบราว์เซอร์ (ทำงานส่วนใหญ่ที่นี่) ─────────────────────────┐
│                                                                                     │
│  React UI ──► Game Engine (ด่าน/ดาว/แรงก์) ──► Progress Store (Dexie/IndexedDB)       │
│     │                                                                               │
│     ├─► TTS Adapter ─────────► Kokoro (Web Worker)      │ Web Speech (สำรอง)          │
│     ├─► Recorder ────────────► MediaRecorder → resample 16kHz                       │
│     ├─► Scoring Adapter ─────► Local: wav2vec2 phoneme + CMUdict (Web Worker)       │
│     │                         └► Cloud: Azure (ผ่าน Worker) — เฉพาะด่านบอส          │
│     ├─► LLM Adapter ─────────► Gemini / Groq (ผ่าน Worker)                          │
│     └─► Video ───────────────► YouTube IFrame API                                   │
│                                                                                     │
└─────────────────────────────────────────────────────────────────────────────────────┘
                     │ (เฉพาะส่วนที่ต้องใช้ API key)
                     ▼
        ┌──── Cloudflare Worker (ฟรี) ────┐
        │  /api/azure-token               │──► Azure Speech (F0)
        │  /api/chat                      │──► Gemini / Groq
        └─────────────────────────────────┘
```

**หลักคิด:** อะไรรันในเบราว์เซอร์ได้ให้รันในเบราว์เซอร์ (ฟรี ไม่จำกัด เป็นส่วนตัว) ใช้ cloud เฉพาะตอนจำเป็น และ API key ต้องไม่ไปอยู่ในโค้ดฝั่งหน้าเว็บ

## 2. Tech stack

| ชั้น | เลือกใช้ | เหตุผล |
|---|---|---|
| ภาษา | TypeScript | กันบั๊กเรื่องโครงสร้างข้อมูลบทเรียน |
| Framework | React + Vite | เร็ว ง่าย มีตัวอย่างเยอะ |
| UI | Tailwind CSS | แต่งเร็ว ไม่ต้องเขียน CSS แยก |
| State | Zustand | เบากว่า Redux พอสำหรับโปรเจกต์นี้ |
| Routing | React Router | หน้าแผนที่ / ด่าน / โปรไฟล์ |
| เก็บข้อมูล | Dexie.js (ครอบ IndexedDB) | เก็บคะแนนและไฟล์เสียง (Blob) ได้ |
| ML ในเบราว์เซอร์ | `@huggingface/transformers` | รันโมเดล wav2vec2 |
| TTS | `kokoro-js` | เสียงดี รันในเครื่อง สัญญาอนุญาต Apache |
| Validate ข้อมูล | Zod | ตรวจไฟล์ JSON บทเรียนตอนโหลด |
| Test | Vitest | ทดสอบ logic การให้คะแนน |
| Backend เล็กๆ | Cloudflare Workers | ซ่อน key ได้ฟรี |
| Hosting | Cloudflare Pages | ฟรี deploy จาก GitHub อัตโนมัติ |
| สร้างรูปการ์ด | `html-to-image` | แปลง DOM เป็น PNG |

## 3. Adapter pattern (สำคัญมาก)

ทุกบริการภายนอกต้องเรียกผ่าน interface เดียว เพื่อให้สลับเจ้าได้

```ts
// src/services/scoring/types.ts
export interface WordScore {
  word: string;
  score: number;            // 0–100
  phonemes?: PhonemeScore[];
  error?: 'mispronounced' | 'omitted' | 'inserted' | null;
}

export interface PhonemeScore {
  expected: string;         // หน่วยเสียงที่ควรเป็น เช่น "θ"
  heard: string | null;     // ที่ระบบได้ยิน เช่น "t"
  ok: boolean;
}

export interface AssessmentResult {
  overall: number;          // 0–100
  accuracy: number;
  fluency?: number;
  completeness: number;
  words: WordScore[];
  engine: 'local' | 'azure' | 'webspeech';
}

export interface PronunciationScorer {
  readonly name: string;
  isReady(): Promise<boolean>;
  assess(audio16k: Float32Array, referenceText: string): Promise<AssessmentResult>;
}
```

ใช้รูปแบบเดียวกันกับ `TtsEngine`, `LlmClient`, `SpeechToText`

```ts
// src/services/index.ts — จุดเดียวที่ต้องแก้ตอนสลับเจ้า
export const scorers = {
  daily: new LocalPhonemeScorer(),   // ฝึกทั่วไป
  boss: new AzureScorer(),           // ด่านบอส
  fallback: new WebSpeechScorer(),
};
```

## 4. การทำงานของ Web Worker

โมเดล ML หนัก ถ้ารันบน main thread หน้าเว็บจะค้าง จึงต้องแยกไปไว้ใน Worker

```
main thread                         ml.worker.ts
───────────                         ────────────
postMessage({type:'load'})   ──►    โหลด wav2vec2 + Kokoro (ครั้งแรกช้า ครั้งต่อไปใช้แคช)
                             ◄──    {type:'progress', pct}
postMessage({type:'score',   ──►    รันโมเดล → ได้หน่วยเสียง
  audio, text})              ◄──    {type:'result', phonemes}
```

ใช้ไลบรารี `comlink` ช่วยให้เรียก Worker ได้เหมือนเรียกฟังก์ชันธรรมดา

## 5. ขนาดดาวน์โหลดโดยประมาณ

| ไฟล์ | ขนาด | หมายเหตุ |
|---|---|---|
| Kokoro (q8) | ~90 MB | โหลดครั้งเดียว แล้วเบราว์เซอร์เก็บแคช |
| wav2vec2 phoneme (q8) | ~300 MB โดยประมาณ (ต้องเช็กจริง) | ตัวที่หนักสุด ควรมีหน้าจอ "กำลังเตรียมโมเดล" |
| CMUdict (JSON) | ~3–4 MB | ตัดให้เหลือเฉพาะคำที่ใช้ในบทเรียนได้ |

> ถ้าโมเดล phoneme หนักเกินไปสำหรับมือถือ แผนสำรองคือ บนมือถือใช้ Azure และบนคอมใช้โมเดลในเครื่อง ระบบ adapter ทำให้สลับตามอุปกรณ์ได้

## 6. รองรับเบราว์เซอร์

- เป้าหลัก: **Chrome / Edge ทั้งบนคอมและ Android** (รองรับ WebGPU/WASM และ MediaRecorder ดีที่สุด)
- Safari บน iOS: ทำงานได้แต่ช้ากว่า ทดสอบทีหลัง
- การอัดเสียงต้องใช้ **HTTPS** (Cloudflare Pages ให้มาอัตโนมัติ) ตอน dev ใช้ `localhost` ได้
