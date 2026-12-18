import * as Comlink from 'comlink';
import type { PhonemeWorkerApi } from '@/workers/phoneme.worker';
import { createProgressAggregator } from '@/services/tts/progress';
import type { TtsProgress } from '@/services/tts/types';
import type { PhonemeRecognizer, PhonemeResult } from './phonemeTypes';

/** wav2vec2 (XLS-R 300M, TIMIT phoneme) ที่รันใน Web Worker ผ่าน transformers.js */
export class Wav2Vec2PhonemeRecognizer implements PhonemeRecognizer {
  readonly name = 'wav2vec2-timit-phoneme-q8';
  private worker: Worker | null = null;
  private api: Comlink.Remote<PhonemeWorkerApi> | null = null;
  private ready = false;

  private getApi(): Comlink.Remote<PhonemeWorkerApi> {
    if (!this.api) {
      this.worker = new Worker(new URL('../../workers/phoneme.worker.ts', import.meta.url), { type: 'module' });
      this.api = Comlink.wrap<PhonemeWorkerApi>(this.worker);
    }
    return this.api;
  }

  isReady(): boolean {
    return this.ready;
  }

  async load(opts: { onProgress?: (p: TtsProgress) => void } = {}): Promise<void> {
    const update = createProgressAggregator();
    const onEvent = Comlink.proxy((e: Parameters<typeof update>[0]) => opts.onProgress?.(update(e)));
    await this.getApi().load(onEvent);
    this.ready = true;
  }

  async recognize(audio16k: Float32Array): Promise<PhonemeResult> {
    // ส่งสำเนาไป เพื่อไม่ให้ buffer ของผู้เรียกถูก transfer จนใช้ต่อไม่ได้
    return this.getApi().recognize(audio16k.slice());
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.api = null;
    this.ready = false;
  }
}
