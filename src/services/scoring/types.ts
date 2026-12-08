export interface WordScore {
  word: string;
  score: number;
  phonemes?: { expected: string; heard: string | null; score: number }[];
}

export interface AssessmentResult {
  overall: number;
  accuracy: number;
  fluency?: number;
  completeness: number;
  words: WordScore[];
  engine: 'local' | 'azure' | 'webspeech';
}

/** ทุก engine ให้คะแนนต้อง implement interface นี้ จะได้สลับผู้ให้บริการได้โดยไม่แก้ UI */
export interface PronunciationScorer {
  name: string;
  isReady(): boolean;
  assess(audio16k: Float32Array, referenceText: string): Promise<AssessmentResult>;
}
