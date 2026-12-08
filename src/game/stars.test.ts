import { describe, expect, it } from 'vitest';
import { calcStars, isPassed, wordColor } from './stars';

describe('calcStars', () => {
  it('ต่ำกว่า 70 ได้ 0 ดาว', () => expect(calcStars(69.9, false)).toBe(0));
  it('70 ได้ 1 ดาว', () => expect(calcStars(70, false)).toBe(1));
  it('80 ได้ 2 ดาว', () => expect(calcStars(80, false)).toBe(2));
  it('90 ได้ 3 ดาวถ้าไม่มีคำแดง', () => expect(calcStars(95, false)).toBe(3));
  it('90 ขึ้นไปแต่มีคำแดง ได้แค่ 2 ดาว', () => expect(calcStars(95, true)).toBe(2));
});

describe('isPassed', () => {
  it('ผ่านเมื่อ ≥ 2 ดาว', () => {
    expect(isPassed(1)).toBe(false);
    expect(isPassed(2)).toBe(true);
  });
});

describe('wordColor', () => {
  it('แบ่งสีตามเกณฑ์', () => {
    expect(wordColor(85)).toBe('green');
    expect(wordColor(84)).toBe('yellow');
    expect(wordColor(60)).toBe('yellow');
    expect(wordColor(59)).toBe('red');
  });
});
