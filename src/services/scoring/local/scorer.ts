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
  private loading: Promise<void> | null = null;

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

  /** โหลดโมเดลและพจนานุกรมพร้อมกัน เรียกซ้ำได้ (โหลดครั้งเดียว) ถ้าล้มเหลวเรียกใหม่ได้ */
  load(opts: { onProgress?: (p: TtsProgress) => void } = {}): Promise<void> {
    this.loading ??= this.doLoad(opts).catch((e: unknown) => {
      this.loading = null;
      throw e;
    });
    return this.loading;
  }

  private async doLoad(opts: { onProgress?: (p: TtsProgress) => void }): Promise<void> {
    await Promise.all([
      this.recognizer.load(opts),
      this.loadLexicon().then((lex) => {
        this.lexicon = lex;
      }),
    ]);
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
