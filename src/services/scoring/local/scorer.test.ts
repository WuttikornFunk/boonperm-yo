import { describe, expect, it } from 'vitest';
import type { Lexicon } from '../cmudict';
import type { PhonemeRecognizer, PhonemeResult } from '../phonemeTypes';
import { LocalPronunciationScorer } from './scorer';

const lex: Lexicon = { need: ['N IY1 D'], call: ['K AO1 L'] };

class FakeRecognizer implements PhonemeRecognizer {
  readonly name = 'fake';
  ready = false;
  loads = 0;
  audios: Float32Array[] = [];
  text: string;
  failWith: Error | null = null;
  /** ทำให้ load() ครั้งถัดไปล้มเหลวหนึ่งครั้ง */
  failLoad = false;
  /** ถ้ามี load() จะรอจนกว่าจะ resolve (ใช้จำลองการโหลดที่ยังไม่เสร็จ) */
  gate: Promise<void> | null = null;
  constructor(text: string) {
    this.text = text;
  }
  isReady(): boolean {
    return this.ready;
  }
  async load(opts?: { onProgress?: (p: { pct: number; label: string }) => void }): Promise<void> {
    this.loads++;
    opts?.onProgress?.({ pct: 50, label: 'ครึ่งทาง' });
    if (this.gate) await this.gate;
    if (this.failLoad) {
      this.failLoad = false;
      throw new Error('model download failed');
    }
    opts?.onProgress?.({ pct: 100, label: 'โหลดโมเดลแล้ว' });
    this.ready = true;
  }
  async recognize(audio16k: Float32Array): Promise<PhonemeResult> {
    if (this.failWith) throw this.failWith;
    this.audios.push(audio16k);
    return { text: this.text, inferenceMs: 7 };
  }
}

describe('LocalPronunciationScorer', () => {
  it('ชื่อ local และยังไม่พร้อมจนกว่าจะ load', async () => {
    const s = new LocalPronunciationScorer(new FakeRecognizer('nid'), async () => lex);
    expect(s.name).toBe('local');
    expect(s.isReady()).toBe(false);
    await s.load();
    expect(s.isReady()).toBe(true);
  });

  it('load ซ้อนกันหลายครั้งโหลดโมเดลและพจนานุกรมแค่ครั้งเดียว', async () => {
    const rec = new FakeRecognizer('nid');
    let lexLoads = 0;
    const s = new LocalPronunciationScorer(rec, async () => {
      lexLoads++;
      return lex;
    });
    await Promise.all([s.load(), s.load()]);
    await s.load();
    expect(rec.loads).toBe(1);
    expect(lexLoads).toBe(1);
  });

  it('ส่งต่อ onProgress ให้ตัวรู้จำเสียง', async () => {
    const seen: string[] = [];
    const s = new LocalPronunciationScorer(new FakeRecognizer('nid'), async () => lex);
    await s.load({ onProgress: (p) => seen.push(p.label) });
    expect(seen).toEqual(['ครึ่งทาง', 'โหลดโมเดลแล้ว']);
  });

  it('assess: ส่งเสียงให้โมเดล แล้วคืนคะแนน + inferenceMs', async () => {
    const rec = new FakeRecognizer('nid kɑl');
    const s = new LocalPronunciationScorer(rec, async () => lex);
    await s.load();
    const audio = new Float32Array([0.1, 0.2]);
    const r = await s.assess(audio, 'need call');
    expect(rec.audios[0]).toBe(audio);
    expect(r.engine).toBe('local');
    expect(r.overall).toBe(100);
    expect(r.inferenceMs).toBe(7);
  });

  it('assess ก่อน load → error ภาษาไทยที่บอกวิธีแก้', async () => {
    const s = new LocalPronunciationScorer(new FakeRecognizer('nid'), async () => lex);
    await expect(s.assess(new Float32Array(1), 'need')).rejects.toThrow(/load/);
  });

  it('ข้อผิดพลาดจากโมเดลถูกส่งต่อ ไม่ถูกกลืน', async () => {
    const rec = new FakeRecognizer('nid');
    const s = new LocalPronunciationScorer(rec, async () => lex);
    await s.load();
    rec.failWith = new Error('model crashed');
    await expect(s.assess(new Float32Array(1), 'need')).rejects.toThrow('model crashed');
  });

  it('โหลดพจนานุกรมล้มเหลว → load ล้ม เรียกใหม่ได้ และไม่โหลดโมเดลที่สำเร็จแล้วซ้ำ', async () => {
    let n = 0;
    const rec = new FakeRecognizer('nid');
    const s = new LocalPronunciationScorer(rec, async () => {
      n++;
      if (n === 1) throw new Error('network down');
      return lex;
    });
    await expect(s.load()).rejects.toThrow('network down');
    expect(s.isReady()).toBe(false);
    await s.load();
    expect(s.isReady()).toBe(true);
    expect(rec.loads).toBe(1);
  });

  it('โหลดโมเดลล้มเหลว → เรียกใหม่ได้ และไม่ดึงพจนานุกรมที่สำเร็จแล้วซ้ำ', async () => {
    let lexLoads = 0;
    const rec = new FakeRecognizer('nid');
    rec.failLoad = true;
    const s = new LocalPronunciationScorer(rec, async () => {
      lexLoads++;
      return lex;
    });
    await expect(s.load()).rejects.toThrow('model download failed');
    await s.load();
    expect(s.isReady()).toBe(true);
    expect(lexLoads).toBe(1);
    expect(rec.loads).toBe(2);
  });

  it('โมเดลเคยพร้อมแล้วกลับไม่พร้อม (เช่น worker ถูก dispose) → load() โหลดใหม่ ไม่คืนของเก่าที่แคชไว้', async () => {
    const rec = new FakeRecognizer('nid');
    let lexLoads = 0;
    const s = new LocalPronunciationScorer(rec, async () => {
      lexLoads++;
      return lex;
    });
    await s.load();
    rec.ready = false;
    expect(s.isReady()).toBe(false);
    await s.load();
    expect(s.isReady()).toBe(true);
    expect(rec.loads).toBe(2);
    expect(lexLoads).toBe(1);
  });

  it('ผู้เรียก load() คนหลังที่เรียกระหว่างกำลังโหลดก็ได้ความคืบหน้า (รวมที่เกิดไปแล้ว)', async () => {
    const rec = new FakeRecognizer('nid');
    let release: () => void = () => {};
    rec.gate = new Promise<void>((r) => {
      release = r;
    });
    const s = new LocalPronunciationScorer(rec, async () => lex);
    const a: string[] = [];
    const b: string[] = [];
    const p1 = s.load({ onProgress: (p) => a.push(p.label) });
    const p2 = s.load({ onProgress: (p) => b.push(p.label) });
    release();
    await Promise.all([p1, p2]);
    expect(a).toEqual(['ครึ่งทาง', 'โหลดโมเดลแล้ว']);
    expect(b).toEqual(['ครึ่งทาง', 'โหลดโมเดลแล้ว']);
    expect(rec.loads).toBe(1);
  });

  it('ผู้ฟังความคืบหน้าถูกเอาออกเมื่อโหลดเสร็จ (ไม่ถูกเรียกในการโหลดรอบถัดไป)', async () => {
    const rec = new FakeRecognizer('nid');
    const s = new LocalPronunciationScorer(rec, async () => lex);
    const a: string[] = [];
    await s.load({ onProgress: (p) => a.push(p.label) });
    const countAfterFirst = a.length;
    rec.ready = false;
    await s.load();
    expect(a).toHaveLength(countAfterFirst);
  });

  it('รับ lexicon เสริมและ options การให้คะแนน', async () => {
    const s = new LocalPronunciationScorer(
      new FakeRecognizer('nid'),
      async () => lex,
      { foo: ['N IY1 D'] },
      { accuracyWeight: 1, completenessWeight: 0 },
    );
    await s.load();
    const r = await s.assess(new Float32Array(1), 'foo call');
    expect(r.unknownWords).toEqual([]);
    expect(r.overall).toBe(r.accuracy);
  });
});
