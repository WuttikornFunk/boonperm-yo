import * as Comlink from 'comlink';
import type { MlWorkerApi } from '@/workers/ml.worker';
import { createProgressAggregator } from './progress';
import type { TtsAudio, TtsDevice, TtsEngine, TtsProgress, TtsVoice } from './types';

/** Kokoro TTS ที่รันใน Web Worker (ไม่ให้หน้าเว็บค้างตอนโหลด/สร้างเสียง) */
export class KokoroTtsEngine implements TtsEngine {
  readonly name = 'kokoro';
  private worker: Worker | null = null;
  private api: Comlink.Remote<MlWorkerApi> | null = null;
  private ready = false;

  private getApi(): Comlink.Remote<MlWorkerApi> {
    if (!this.api) {
      this.worker = new Worker(new URL('../../workers/ml.worker.ts', import.meta.url), { type: 'module' });
      this.api = Comlink.wrap<MlWorkerApi>(this.worker);
    }
    return this.api;
  }

  isReady(): boolean {
    return this.ready;
  }

  async load(opts: { device?: TtsDevice; onProgress?: (p: TtsProgress) => void } = {}): Promise<void> {
    const update = createProgressAggregator();
    const onEvent = Comlink.proxy((e: Parameters<typeof update>[0]) => opts.onProgress?.(update(e)));
    await this.getApi().loadTts(opts.device ?? 'wasm', onEvent);
    this.ready = true;
  }

  listVoices(): Promise<TtsVoice[]> {
    return this.getApi().listVoices();
  }

  speak(text: string, opts: { voice?: string; speed?: number } = {}): Promise<TtsAudio> {
    return this.getApi().generate(text, opts.voice ?? 'af_heart', opts.speed ?? 1);
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.api = null;
    this.ready = false;
  }
}
