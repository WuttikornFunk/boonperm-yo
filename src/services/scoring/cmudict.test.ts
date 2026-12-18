import { describe, expect, it } from 'vitest';
import { parseCmudict } from './cmudict';

describe('parseCmudict', () => {
  it('อ่านบรรทัดปกติ: คำ → รายการคำอ่าน', () => {
    const lex = parseCmudict('need N IY1 D\nchurch CH ER1 CH\n');
    expect(lex.need).toEqual(['N IY1 D']);
    expect(lex.church).toEqual(['CH ER1 CH']);
  });

  it('รวมคำอ่านทางเลือก word(2) เข้ากับคำหลัก โดยคงลำดับ', () => {
    const lex = parseCmudict('read R IY1 D\nread(2) R EH1 D\nread(3) R IY1 D\n');
    expect(lex.read).toEqual(['R IY1 D', 'R EH1 D']);
    expect(Object.keys(lex)).toEqual(['read']);
  });

  it('ข้ามบรรทัดคอมเมนต์ ;;; และบรรทัดว่าง', () => {
    const lex = parseCmudict(';;; comment\n\nneed N IY1 D\n   \n');
    expect(Object.keys(lex)).toEqual(['need']);
  });

  it('ตัดคอมเมนต์ท้ายบรรทัด', () => {
    expect(parseCmudict('foo F UW1 # คำทดสอบ\n').foo).toEqual(['F UW1']);
  });

  it("เก็บคำที่ขึ้นต้นด้วย apostrophe และเปลี่ยนเป็นตัวพิมพ์เล็ก", () => {
    const lex = parseCmudict("'bout B AW1 T\nDon't D OW1 N T\n");
    expect(lex["'bout"]).toEqual(['B AW1 T']);
    expect(lex["don't"]).toEqual(['D OW1 N T']);
  });

  it('รองรับท้ายบรรทัดแบบ Windows (CRLF)', () => {
    const lex = parseCmudict('need N IY1 D\r\nchurch CH ER1 CH\r\n');
    expect(lex.need).toEqual(['N IY1 D']);
    expect(lex.church).toEqual(['CH ER1 CH']);
  });

  it('คำชื่อเดียวกับ property ของ Object ไม่ทำให้ค้นผิด', () => {
    const lex = parseCmudict('constructor K AH0 N S T R AH1 K T ER0\n');
    expect(lex.constructor).toEqual(['K AH0 N S T R AH1 K T ER0']);
  });
});
