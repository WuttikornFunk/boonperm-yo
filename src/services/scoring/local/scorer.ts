import { VAD } from '@/game/config';
import { trimSilence } from '@/services/audio/vad';
import type { TrimStats, VadOptions } from '@/services/audio/vad';
import type { TtsProgress } from '@/services/tts/types';
import type { Lexicon } from '../cmudict';
import { loadCmudict } from '../lexicon';
import type { PhonemeRecognizer } from '../phonemeTypes';
import type { PronunciationScorer } from '../types';
import { assessFromPhonemeText } from './assess';
import type { LocalAssessment } from './assess';
import type { ScoringOptions } from './scoringConfig';

/** ผลการตัดความเงียบก่อนส่งโมเดล (#15) ใช้แสดงที่แผงดีบักและปรับเทียบค่าใน VAD */
export interface TrimReport {
  /** VAD.enabled ตอนประเมิน (false = ไม่ได้ตัด) */
  enabled: boolean;
  /** false = VAD มั่นใจว่าไม่มีเสียงพูด จึงไม่ส่งโมเดล (enabled=false จะเป็น true เสมอ) */
  speechFound: boolean;
  originalSamples: number;
  trimmedSamples: number;
  /** ช่วงที่เก็บไว้ในเสียงเดิม [startSample, endSample) */
  startSample: number;
  endSample: number;
  /** เวลาที่ใช้ตัด (ms) วัดเฉพาะ trimSilence ไม่รวมเวลาที่โมเดลใช้ */
  trimMs: number;
  stats: TrimStats;
}

export type ScorerResult = LocalAssessment & {
  /** เวลาที่โมเดลใช้ประมวลผลเสียง (มิลลิวินาที) 0 ถ้าไม่ได้ส่งโมเดล (ไม่พบเสียงพูด) */
  inferenceMs: number;
  trim: TrimReport;
};

const NO_STATS: TrimStats = { frames: 0, noiseFloorRms: 0, peakRms: 0, thresholdRms: 0 };

/** engine ให้คะแนนในเครื่อง: โมเดลหน่วยเสียง + CMUdict + จัดแนว + คิดคะแนน */
export class LocalPronunciationScorer implements PronunciationScorer {
  readonly name = 'local';
  private readonly recognizer: PhonemeRecognizer;
  private readonly loadLexicon: () => Promise<Lexicon>;
  private readonly extra: Lexicon;
  private readonly options: ScoringOptions;
  private readonly vad: VadOptions & { enabled: boolean };
  private lexicon: Lexicon | null = null;
  // แยกการโหลดสองฝั่ง เพื่อให้ลองใหม่ได้เฉพาะฝั่งที่ล้มเหลว (ไม่ดาวน์โหลดฝั่งที่สำเร็จแล้วซ้ำ)
  private lexiconLoading: Promise<void> | null = null;
  private recognizerLoading: Promise<void> | null = null;
  private recognizerLoaded = false;
  private readonly progressListeners = new Set<(p: TtsProgress) => void>();
  private lastProgress: TtsProgress | null = null;

  constructor(
    recognizer: PhonemeRecognizer,
    loadLexicon: () => Promise<Lexicon> = () => loadCmudict(),
    extra: Lexicon = {},
    options: ScoringOptions = {},
    vad: VadOptions & { enabled: boolean } = VAD,
  ) {
    this.recognizer = recognizer;
    this.loadLexicon = loadLexicon;
    this.extra = extra;
    this.options = options;
    this.vad = vad;
  }

  isReady(): boolean {
    return this.lexicon !== null && this.recognizer.isReady();
  }

  /**
   * โหลดโมเดลและพจนานุกรมพร้อมกัน เรียกซ้ำได้ (แต่ละฝั่งโหลดครั้งเดียว ฝั่งที่ล้มเหลวลองใหม่ได้)
   * ผู้เรียกหลายคนได้ความคืบหน้าเหมือนกัน (รวมที่เกิดขึ้นก่อนเรียก) และถ้าโมเดลเคยพร้อมแล้วหลุด
   * (เช่น worker ถูก dispose) การเรียก load() อีกครั้งจะโหลดใหม่
   */
  load(opts: { onProgress?: (p: TtsProgress) => void } = {}): Promise<void> {
    if (this.recognizerLoaded && !this.recognizer.isReady()) {
      this.recognizerLoading = null;
      this.recognizerLoaded = false;
      this.lastProgress = null;
    }
    const { onProgress } = opts;
    if (onProgress) {
      this.progressListeners.add(onProgress);
      if (this.lastProgress) onProgress(this.lastProgress);
    }
    this.lexiconLoading ??= this.loadLexicon()
      .then((lex) => {
        this.lexicon = lex;
      })
      .catch((e: unknown) => {
        this.lexiconLoading = null;
        throw e;
      });
    this.recognizerLoading ??= this.recognizer
      .load({
        onProgress: (p) => {
          this.lastProgress = p;
          this.progressListeners.forEach((l) => l(p));
        },
      })
      .then(() => {
        this.recognizerLoaded = true;
      })
      .catch((e: unknown) => {
        this.recognizerLoading = null;
        throw e;
      });
    return Promise.all([this.lexiconLoading, this.recognizerLoading])
      .then(() => undefined)
      .finally(() => {
        if (onProgress) this.progressListeners.delete(onProgress);
      });
  }

  async assess(audio16k: Float32Array, referenceText: string): Promise<ScorerResult> {
    const lexicon = this.lexicon;
    if (lexicon === null || !this.recognizer.isReady()) {
      throw new Error('ระบบให้คะแนนยังไม่ได้โหลด ต้องเรียก load() ก่อน');
    }

    // ตัดความเงียบเฉพาะเสียงที่ส่งโมเดล (ไม่แตะ audio16k ของผู้เรียก จึงใช้ "ฟังเสียงของฉัน" ได้เหมือนเดิม)
    const t0 = performance.now();
    const trimmed = this.vad.enabled ? trimSilence(audio16k, this.vad) : null;
    const trimMs = trimmed ? performance.now() - t0 : 0;
    const trim: TrimReport = trimmed
      ? {
          enabled: true,
          speechFound: trimmed.speechFound,
          originalSamples: trimmed.originalSamples,
          trimmedSamples: trimmed.audio.length,
          startSample: trimmed.startSample,
          endSample: trimmed.endSample,
          trimMs,
          stats: trimmed.stats,
        }
      : {
          enabled: false,
          speechFound: true,
          originalSamples: audio16k.length,
          trimmedSamples: audio16k.length,
          startSample: 0,
          endSample: audio16k.length,
          trimMs: 0,
          stats: NO_STATS,
        };

    if (!trim.speechFound) {
      // ไม่พบเสียงพูด: ไม่เสียเวลา inference ให้ผลเหมือนโมเดลไม่ได้ยินอะไร แล้วให้ UI แยกสาเหตุจาก trim.speechFound
      return { ...assessFromPhonemeText(referenceText, '', lexicon, this.extra, this.options), inferenceMs: 0, trim };
    }

    // recognizer ได้ subarray ของ buffer เดิม (ไม่ใช่สำเนา) ปลอดภัยเพราะ wav2vec2.ts ทำสำเนาด้วย slice() ก่อนส่งเข้า worker
    // จึงไม่กระทบ myAudio ของหน้า /practice อย่าเปลี่ยนเป็น transfer (ย้าย buffer) เพราะจะทำให้เสียงต้นฉบับใช้ต่อไม่ได้
    const { text, inferenceMs } = await this.recognizer.recognize(trimmed ? trimmed.audio : audio16k);
    return { ...assessFromPhonemeText(referenceText, text, lexicon, this.extra, this.options), inferenceMs, trim };
  }
}
