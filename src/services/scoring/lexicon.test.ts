import { describe, expect, it } from 'vitest';
import { CMUDICT_URL, loadCmudict } from './lexicon';

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });

describe('loadCmudict', () => {
  it('โหลดไฟล์ที่ path มาตรฐานและคืน Lexicon', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ need: ['N IY1 D'], read: ['R EH1 D', 'R IY1 D'] }));
    }) as typeof fetch;
    const lex = await loadCmudict(fetchImpl);
    expect(urls).toEqual([CMUDICT_URL]);
    expect(CMUDICT_URL).toBe('/data/cmudict.json');
    expect(lex.need).toEqual(['N IY1 D']);
  });

  it('ระบุ URL เองได้', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response('{"a":["AH0"]}');
    }) as typeof fetch;
    await loadCmudict(fetchImpl, '/x/dict.json');
    expect(urls).toEqual(['/x/dict.json']);
  });

  it('HTTP ผิดพลาด → error ที่บอกรหัสและวิธีแก้', async () => {
    const f = (async () => new Response('nope', { status: 404 })) as typeof fetch;
    await expect(loadCmudict(f)).rejects.toThrow(/404/);
    await expect(loadCmudict(f)).rejects.toThrow(/build:cmudict/);
  });

  it('ได้หน้า HTML แทน JSON (SPA ตอบ index.html เมื่อไม่มีไฟล์) → error ที่เข้าใจได้', async () => {
    const f = (async () => new Response('<!doctype html><html></html>', { status: 200 })) as typeof fetch;
    await expect(loadCmudict(f)).rejects.toThrow(/ไม่ใช่ JSON/);
  });

  it('รูปแบบไม่ถูกต้อง (array, ว่าง, ค่าไม่ใช่ string[]) → error', async () => {
    await expect(loadCmudict(json([1, 2]) as typeof fetch)).rejects.toThrow(/รูปแบบ/);
    await expect(loadCmudict(json({}) as typeof fetch)).rejects.toThrow(/รูปแบบ/);
    await expect(loadCmudict(json({ need: 'N IY1 D' }) as typeof fetch)).rejects.toThrow(/รูปแบบ/);
    await expect(loadCmudict(json({ need: [1] }) as typeof fetch)).rejects.toThrow(/รูปแบบ/);
  });

  it('ตรวจทุกรายการ ไม่ใช่แค่ต้นไฟล์ (ไฟล์เสียท้ายไฟล์ต้องไม่ผ่าน)', async () => {
    const body: Record<string, unknown> = {};
    for (let i = 0; i < 50; i++) body[`w${i}`] = ['AH0'];
    body.zzz = 'ไม่ใช่รายการ';
    await expect(loadCmudict(json(body) as typeof fetch)).rejects.toThrow(/รูปแบบ/);
  });
});
