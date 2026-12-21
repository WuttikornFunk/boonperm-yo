import { describe, expect, it } from 'vitest';
import { VAD } from '@/game/config';
import type { Lexicon } from '../cmudict';
import type { PhonemeRecognizer, PhonemeResult } from '../phonemeTypes';
import { assessFromPhonemeText } from './assess';
import { LocalPronunciationScorer } from './scorer';

const lex: Lexicon = { need: ['N IY1 D'], call: ['K AO1 L'] };

class FakeRecognizer implements PhonemeRecognizer {
  readonly name = 'fake';
  ready = false;
  loads = 0;
  /** จำนวนครั้งที่ recognize() ถูกเรียก (นับก่อนทำงานอื่น แม้ล้มเหลว) */
  calls = 0;
  /** หน่วงเวลา recognize() (ms) ใช้เช็กว่า trimMs ไม่รวมเวลาโมเดล */
  delayMs = 0;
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
    this.calls++;
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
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

  describe('ตัดความเงียบก่อนส่งโมเดล (VAD, #15)', () => {
    const SR = 16_000;
    const zeros = (s: number) => new Float32Array(Math.round(s * SR));
    const tone = (s: number, amp: number) => {
      const out = new Float32Array(Math.round(s * SR));
      for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * 440 * i) / SR);
      return out;
    };
    const concat = (...parts: Float32Array[]) => {
      const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      return out;
    };
    /** เงียบ 1 วินาที + พูด 0.5 วินาที + เงียบ 1 วินาที */
    const clip = () => concat(zeros(1), tone(0.5, 0.3), zeros(1));
    const vadOff = { ...VAD, enabled: false };

    async function ready(rec: FakeRecognizer, vad: typeof VAD | typeof vadOff = VAD) {
      const s = new LocalPronunciationScorer(rec, async () => lex, {}, {}, vad);
      await s.load();
      return s;
    }

    it('recognizer ได้รับเสียงที่สั้นลงจริง (เฉพาะช่วงที่พูด + padding) และค่าตรงกับเสียงเดิม', async () => {
      const rec = new FakeRecognizer('nid kɑl');
      const s = await ready(rec);
      const audio = clip();
      const r = await s.assess(audio, 'need call');
      const sent = rec.audios[0]!;
      expect(sent.length).toBeLessThan(audio.length);
      expect(sent.length).toBe(r.trim.trimmedSamples);
      expect(sent[0]).toBe(audio[r.trim.startSample]);
      expect(sent[sent.length - 1]).toBe(audio[r.trim.endSample - 1]);
    });

    it('ScorerResult มีข้อมูลการตัด: ความยาวก่อน/หลัง, ตำแหน่ง, stats และเวลาที่ใช้ตัด', async () => {
      const s = await ready(new FakeRecognizer('nid kɑl'));
      const audio = clip();
      const { trim } = await s.assess(audio, 'need call');
      expect(trim.enabled).toBe(true);
      expect(trim.speechFound).toBe(true);
      expect(trim.originalSamples).toBe(audio.length);
      expect(trim.endSample - trim.startSample).toBe(trim.trimmedSamples);
      expect(trim.startSample).toBeGreaterThan(0);
      expect(trim.endSample).toBeLessThan(audio.length);
      expect(trim.stats.frames).toBe(Math.floor(audio.length / 320));
      expect(trim.stats.peakRms).toBeGreaterThan(trim.stats.thresholdRms);
      expect(trim.stats.thresholdRms).toBeGreaterThan(0);
      expect(trim.trimMs).toBeGreaterThanOrEqual(0);
    });

    it('ไม่แก้เสียงต้นฉบับ (ผู้เรียกยังใช้เสียงเดิมสำหรับ "ฟังเสียงของฉัน" ได้)', async () => {
      const s = await ready(new FakeRecognizer('nid kɑl'));
      const audio = clip();
      const before = audio.slice();
      await s.assess(audio, 'need call');
      expect(audio).toEqual(before);
    });

    it('enabled=false → ส่งเสียงเดิมตัวเดิมให้โมเดล และผลเหมือนเดิมทุกประการ', async () => {
      const rec = new FakeRecognizer('nid kɑl');
      const s = await ready(rec, vadOff);
      const audio = clip();
      const r = await s.assess(audio, 'need call');
      expect(rec.audios[0]).toBe(audio);
      expect(r.trim).toEqual({
        enabled: false,
        speechFound: true,
        originalSamples: audio.length,
        trimmedSamples: audio.length,
        startSample: 0,
        endSample: audio.length,
        trimMs: 0,
        stats: { frames: 0, noiseFloorRms: 0, peakRms: 0, thresholdRms: 0 },
      });
      const { trim: _trim, ...rest } = r;
      expect(rest).toEqual({ ...assessFromPhonemeText('need call', 'nid kɑl', lex), inferenceMs: 7 });
    });

    it('ไม่พบเสียงพูด → ไม่เรียก recognizer เลย (แม้โมเดลจะล้มถ้าถูกเรียก)', async () => {
      const rec = new FakeRecognizer('nid kɑl');
      rec.failWith = new Error('ต้องไม่ถูกเรียก');
      const s = await ready(rec);
      const r = await s.assess(zeros(1.5), 'need call');
      expect(rec.calls).toBe(0);
      expect(r.trim.speechFound).toBe(false);
      expect(r.trim.trimmedSamples).toBe(0);
    });

    it('ไม่พบเสียงพูด → inferenceMs = 0, heard ว่าง, ทุกคำไม่ถูกพูด, คะแนน 0', async () => {
      const s = await ready(new FakeRecognizer('nid kɑl'));
      const r = await s.assess(zeros(1.5), 'need call');
      expect(r.inferenceMs).toBe(0);
      expect(r.heard).toBe('');
      expect(r.words.map((w) => w.spoken)).toEqual([false, false]);
      expect(r.overall).toBe(0);
      expect(r.engine).toBe('local');
    });

    it('trimMs วัดเฉพาะการตัด ไม่รวมเวลาที่โมเดลใช้', async () => {
      const rec = new FakeRecognizer('nid kɑl');
      rec.delayMs = 150;
      const s = await ready(rec);
      const r = await s.assess(clip(), 'need call');
      expect(rec.calls).toBe(1);
      expect(r.trim.trimMs).toBeLessThan(100);
    });

    it('คลิปสั้นกว่า minOutputMs ถูกส่งต่อทั้งคลิปโดยไม่ตัดสินว่าเงียบ', async () => {
      const rec = new FakeRecognizer('nid');
      const s = await ready(rec);
      const tiny = new Float32Array(10);
      const r = await s.assess(tiny, 'need');
      expect(rec.audios[0]).toBe(tiny);
      expect(r.trim.speechFound).toBe(true);
    });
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
