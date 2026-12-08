import { describe, expect, it } from 'vitest';
import { World, findDuplicateIds } from './schema';

const base = {
  id: 'x.w', track: 'x', title: 't', order: 1, unlock: { requires: [] },
  stages: [{ id: 's1', title: 's', steps: [{ type: 'word-drill', passScore: 75, items: [{ id: 'a', text: 'cat' }] }] }],
};

describe('World schema', () => {
  it('รับข้อมูลถูกต้อง', () => expect(World.safeParse(base).success).toBe(true));
  it('ปฏิเสธ step type ที่ไม่รู้จัก', () => {
    const bad = structuredClone(base) as any;
    bad.stages[0].steps[0].type = 'nope';
    expect(World.safeParse(bad).success).toBe(false);
  });
  it('จับ id ซ้ำ', () => {
    const w = World.parse(base);
    w.stages.push({ id: 's1', title: 'dup', steps: [] });
    expect(findDuplicateIds(w)).toContain('s1');
  });
});
