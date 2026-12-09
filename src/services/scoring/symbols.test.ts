import { describe, expect, it } from 'vitest';
import { countSymbols } from './symbols';

describe('countSymbols', () => {
  it('นับสัญลักษณ์และไม่นับช่องว่าง', () => {
    const r = countSymbols('hə lo həlo');
    expect(r.find((s) => s.symbol === 'h')?.count).toBe(2);
    expect(r.some((s) => s.symbol === ' ')).toBe(false);
  });

  it('คืนรหัส Unicode เพื่อแยกตัวที่หน้าตาคล้ายกัน', () => {
    expect(countSymbols('ə')[0]).toEqual({ symbol: 'ə', codePoint: 'U+0259', count: 1 });
  });

  it('เรียงจากพบบ่อยไปน้อย', () => {
    const r = countSymbols('abbccc');
    expect(r.map((s) => s.symbol)).toEqual(['c', 'b', 'a']);
  });

  it('ข้อความว่างได้ผลว่าง', () => {
    expect(countSymbols('  ')).toEqual([]);
  });
});
