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
  constructor(text: string) {
    this.text = text;
  }
  isReady(): boolean {
    return this.ready;
  }
  async load(opts?: { onProgress?: (p: { pct: number; label: string }) => void }): Promise<void> {
    this.loads++;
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
    expect(seen).toEqual(['โหลดโมเดลแล้ว']);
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

  it('โหลดพจนานุกรมล้มเหลว → load ล้ม แต่เรียกใหม่ได้ (ไม่จำความล้มเหลวถาวร)', async () => {
    let n = 0;
    const s = new LocalPronunciationScorer(new FakeRecognizer('nid'), async () => {
      n++;
      if (n === 1) throw new Error('network down');
      return lex;
    });
    await expect(s.load()).rejects.toThrow('network down');
    expect(s.isReady()).toBe(false);
    await s.load();
    expect(s.isReady()).toBe(true);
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
