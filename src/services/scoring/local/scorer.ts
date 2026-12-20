import type { Lexicon } from '../cmudict';
import { loadCmudict } from '../lexicon';
import type { PhonemeRecognizer } from '../phonemeTypes';
import type { PronunciationScorer } from '../types';
import type { TtsProgress } from '@/services/tts/types';
import { assessFromPhonemeText } from './assess';
import type { LocalAssessment } from './assess';
import type { ScoringOptions } from './scoringConfig';

export type ScorerResult = LocalAssessment & {
  /** เวลาที่โมเดลใช้ประมวลผลเสียง (มิลลิวินาที) */
  inferenceMs: number;
};

/** engine ให้คะแนนในเครื่อง: โมเดลหน่วยเสียง + CMUdict + จัดแนว + คิดคะแนน */
export class LocalPronunciationScorer implements PronunciationScorer {
  readonly name = 'local';
  private readonly recognizer: PhonemeRecognizer;
  private readonly loadLexicon: () => Promise<Lexicon>;
  private readonly extra: Lexicon;
  private readonly options: ScoringOptions;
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
  ) {
    this.recognizer = recognizer;
    this.loadLexicon = loadLexicon;
    this.extra = extra;
    this.options = options;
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
    const { text, inferenceMs } = await this.recognizer.recognize(audio16k);
    return { ...assessFromPhonemeText(referenceText, text, lexicon, this.extra, this.options), inferenceMs };
  }
}
