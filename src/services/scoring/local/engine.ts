import { loadCmudict } from '../lexicon';
import type { PhonemeRecognizer } from '../phonemeTypes';
import { timedFetch } from '../timedFetch';
import type { LexiconTimings } from '../timedFetch';
import { Wav2Vec2PhonemeRecognizer } from '../wav2vec2';
import type { TtsProgress } from '@/services/tts/types';
import { LocalPronunciationScorer } from './scorer';

/** สิ่งที่ engine ต้องใช้จากภายนอก แยกออกมาเพื่อฉีดของปลอมในเทสต์ (node ไม่มี Worker) */
export interface ScoringEngineDeps {
  createRecognizer: () => PhonemeRecognizer;
  fetch: typeof fetch;
  now: () => number;
}

const defaultDeps = (): ScoringEngineDeps => ({
  createRecognizer: () => new Wav2Vec2PhonemeRecognizer(),
  fetch: (input, init) => fetch(input, init),
  now: () => performance.now(),
});

/**
 * ระบบให้คะแนนที่อยู่ได้ตลอดอายุแท็บ (#33): โมเดลไม่ถูกทิ้งเมื่อผู้ใช้สลับหน้า
 * จึงไม่ต้องโหลด ~355 MB เข้า worker ใหม่ทุกครั้งที่กลับเข้าหน้าฝึก
 */
export class ScoringEngine {
  readonly scorer: LocalPronunciationScorer;
  /** เวลาโหลดพจนานุกรมครั้งล่าสุด (ดาวน์โหลด/parse) */
  readonly lexTimings: LexiconTimings = { fetchMs: null, parseMs: null };
  /** เวลาโหลดโมเดล + พจนานุกรมครั้งที่สำเร็จล่าสุด (วินาที) */
  modelLoadSec: number | undefined = undefined;
  private readonly now: () => number;
  private loading: Promise<void> | null = null;

  constructor(deps: ScoringEngineDeps) {
    this.now = deps.now;
    this.scorer = new LocalPronunciationScorer(deps.createRecognizer(), () =>
      loadCmudict(timedFetch(deps.fetch, this.lexTimings)),
    );
  }

  isReady(): boolean {
    return this.scorer.isReady();
  }

  isLoading(): boolean {
    return this.loading !== null;
  }

  /**
   * เริ่มโหลด หรือเกาะการโหลดที่กำลังเกิดอยู่ (ไม่ดาวน์โหลดซ้ำ) ผู้เรียกทุกคนได้ผลลัพธ์เดียวกัน
   * และได้ความคืบหน้ารวมที่เกิดไปแล้ว ล้มเหลวแล้วเรียกใหม่ได้
   */
  load(opts: { onProgress?: (p: TtsProgress) => void } = {}): Promise<void> {
    if (this.isReady()) return Promise.resolve();
    // scorer รวมการโหลดซ้อนให้เหลือครั้งเดียวและส่งความคืบหน้าให้ผู้ฟังทุกคนอยู่แล้ว
    const p = this.scorer.load(opts);
    if (this.loading) {
      void p.catch(() => {}); // ข้อผิดพลาดเดียวกันส่งผ่าน this.loading แล้ว กันไม่ให้เป็น unhandled rejection
      return this.loading;
    }
    const t0 = this.now();
    this.loading = p
      .then(() => {
        this.modelLoadSec = (this.now() - t0) / 1000;
      })
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }
}

let instance: ScoringEngine | null = null;

/**
 * engine ตัวเดียวต่อแท็บ สร้างเมื่อถูกเรียกครั้งแรก (ไม่ใช่ตอน import)
 * deps ใช้เฉพาะตอนสร้างครั้งแรกเท่านั้น
 */
export function getScoringEngine(deps?: Partial<ScoringEngineDeps>): ScoringEngine {
  instance ??= new ScoringEngine({ ...defaultDeps(), ...deps });
  return instance;
}

/** ใช้ในเทสต์เท่านั้น: ทิ้งตัวเดิมเพื่อให้แต่ละเทสต์เริ่มใหม่ */
export function resetScoringEngineForTests(): void {
  instance = null;
}
