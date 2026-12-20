/** เกณฑ์ทั้งหมดอยู่ที่นี่ เพื่อปรับได้หลังปรับเทียบระบบให้คะแนน (Sprint 1) */
export const GAME = {
  star1: 70,
  star2: 80,
  star3: 90,
  passStars: 2,
  wordGreen: 85,
  wordYellow: 60,
} as const;

/** ค่าตั้งต้นของระบบให้คะแนนออกเสียง (src/services/scoring/local) — ปรับหลังปรับเทียบกับเสียงจริงใน #14 */
export const SCORING = {
  /** คะแนน (0–1) ของหน่วยเสียงตามชนิดผลเทียบ */
  phonemeScore: { match: 1, equiv: 1, near: 0.5, sub: 0, del: 0 },
  /** หักจากคะแนนคำ (สัดส่วน 0–1) ต่อเสียงเกิน 1 ตัว */
  insertionPenalty: 0.1,
  /** คำนับว่า "พูดแล้ว" เมื่อสัดส่วนหน่วยเสียงที่ไม่ใช่ del ≥ ค่านี้ */
  spokenThreshold: 1 / 3,
  /** overall = accuracyWeight·accuracy + completenessWeight·completeness */
  accuracyWeight: 0.8,
  completenessWeight: 0.2,
} as const;

/** หน้า /practice (#14) */
export const PRACTICE = {
  /** parse พจนานุกรมบน main thread เกินค่านี้ (ms) → ควรย้ายเข้า worker (CLAUDE.md ข้อ 5: งาน > 50 ms) */
  maxParseMs: 50,
} as const;
