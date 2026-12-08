import { describe, expect, it } from 'vitest';
import type { Step, World } from '@/content/schema';
import { isStageUnlocked, isWorldUnlocked } from './unlock';

const step: Step = { type: 'word-drill', passScore: 75, items: [] };
const w1: World = {
  id: 'w1', track: 'core', title: 'w1', order: 1, unlock: { requires: [] },
  stages: [{ id: 'a', title: 'a', steps: [step] }, { id: 'b', title: 'b', steps: [step] }],
};
const w2: World = { ...w1, id: 'w2', order: 2, unlock: { requires: ['w1'] }, stages: [{ id: 'c', title: 'c', steps: [step] }] };

describe('unlock', () => {
  it('ด่านแรกเปิดเสมอ', () => expect(isStageUnlocked(w1, 0, {})).toBe(true));
  it('ด่านสองปิดจนกว่าด่านแรกจะได้ 2 ดาว', () => {
    expect(isStageUnlocked(w1, 1, { a: 1 })).toBe(false);
    expect(isStageUnlocked(w1, 1, { a: 2 })).toBe(true);
  });
  it('โลกสองเปิดเมื่อโลกหนึ่งผ่านครบ', () => {
    expect(isWorldUnlocked(w2, [w1, w2], { a: 2 })).toBe(false);
    expect(isWorldUnlocked(w2, [w1, w2], { a: 2, b: 3 })).toBe(true);
  });
});
