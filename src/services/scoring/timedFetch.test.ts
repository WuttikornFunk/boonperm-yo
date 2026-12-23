import { describe, expect, it } from 'vitest';
import { loadCmudict } from '@/services/scoring/lexicon';
import { timedFetch } from './timedFetch';
import type { LexiconTimings } from './timedFetch';

const sink = (): LexiconTimings => ({ fetchMs: null, parseMs: null });

describe('timedFetch', () => {
  it('วัดเวลาโหลดและ parse แยกกัน และ loadCmudict ยังได้พจนานุกรมถูกต้อง', async () => {
    const s = sink();
    const lex = await loadCmudict(timedFetch(async () => new Response('{"need":["N IY1 D"]}'), s));
    expect(lex).toEqual({ need: ['N IY1 D'] });
    expect(typeof s.fetchMs).toBe('number');
    expect(typeof s.parseMs).toBe('number');
  });

  it('HTTP ล้มเหลว → error เดิมของ loadCmudict และไม่มีเวลา parse', async () => {
    const s = sink();
    await expect(loadCmudict(timedFetch(async () => new Response('', { status: 404 }), s))).rejects.toThrow(/HTTP 404/);
    expect(typeof s.fetchMs).toBe('number');
    expect(s.parseMs).toBeNull();
  });

  it('ได้หน้า HTML แทน JSON → error เดิม และยังวัดเวลา parse ที่ล้มได้', async () => {
    const s = sink();
    await expect(loadCmudict(timedFetch(async () => new Response('<!doctype html>'), s))).rejects.toThrow(/ไม่ใช่ JSON/);
    expect(typeof s.parseMs).toBe('number');
  });

  it('ล้างค่าเก่าทุกครั้งที่เรียก (ไม่ค้างค่าจากรอบก่อน)', async () => {
    const s: LexiconTimings = { fetchMs: 999, parseMs: 999 };
    await expect(loadCmudict(timedFetch(async () => new Response('', { status: 500 }), s))).rejects.toThrow();
    expect(s.parseMs).toBeNull();
    expect(s.fetchMs).not.toBe(999);
  });
});
