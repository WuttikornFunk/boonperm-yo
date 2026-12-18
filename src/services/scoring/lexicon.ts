import type { Lexicon } from './cmudict';

/** ไฟล์นี้สร้างโดย `npm run build:cmudict` (ผูกกับ prebuild/predev) แล้ว Vite คัดลอกจาก public/ */
export const CMUDICT_URL = '/data/cmudict.json';

function isLexicon(data: unknown): data is Lexicon {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  const entries = Object.entries(data);
  if (entries.length === 0) return false;
  // ตรวจตัวอย่างไม่กี่รายการพอ (ไฟล์มี 126,000 คำ ไม่ต้องไล่ทั้งหมดทุกครั้ง)
  return entries.slice(0, 5).every(([, v]) => Array.isArray(v) && v.every((p) => typeof p === 'string'));
}

/** โหลดพจนานุกรม CMUdict (คำ → คำอ่าน ARPAbet) ที่ build ไว้ — ข้อความ error บอกวิธีแก้เมื่อไฟล์ไม่มี */
export async function loadCmudict(
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  url: string = CMUDICT_URL,
): Promise<Lexicon> {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`โหลดพจนานุกรมไม่สำเร็จ (HTTP ${res.status}) ลองรัน npm run build:cmudict`);
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    // เซิร์ฟเวอร์แบบ SPA ตอบ index.html (200) เมื่อไม่มีไฟล์ จึงต้องดักตรงนี้
    throw new Error('cmudict.json ไม่ใช่ JSON (ไฟล์อาจยังไม่ถูกสร้าง ลองรัน npm run build:cmudict)');
  }
  if (!isLexicon(data)) throw new Error('รูปแบบ cmudict.json ไม่ถูกต้อง');
  return data;
}
