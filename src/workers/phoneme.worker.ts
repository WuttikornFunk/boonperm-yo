/// <reference lib="webworker" />
import './installHfProxy'; // ต้องอยู่ก่อน import transformers
import * as Comlink from 'comlink';
import { pipeline } from '@huggingface/transformers';
import type { HubProgressEvent } from '@/services/tts/progress';

export const PHONEME_MODEL_ID = 'robg/speako-phoneme-recognizer';

type Recognizer = (audio: Float32Array) => Promise<{ text: string } | Array<{ text: string }>>;
let recognizer: Recognizer | null = null;

const api = {
  /** โหลดโมเดล (ครั้งแรกดาวน์โหลด ~355 MB ครั้งต่อไปใช้แคชของเบราว์เซอร์) */
  async load(onEvent: (e: HubProgressEvent) => void): Promise<void> {
    if (recognizer) return;
    const p = await pipeline('automatic-speech-recognition', PHONEME_MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (e: unknown) => onEvent(e as HubProgressEvent),
    });
    recognizer = p as unknown as Recognizer;
    onEvent({ status: 'ready' });
  },

  isReady(): boolean {
    return recognizer !== null;
  },

  async recognize(audio: Float32Array): Promise<{ text: string; inferenceMs: number }> {
    if (!recognizer) throw new Error('ยังไม่ได้โหลดโมเดลแยกหน่วยเสียง');
    const t0 = performance.now();
    const out = await recognizer(audio);
    const inferenceMs = performance.now() - t0;
    const text = (Array.isArray(out) ? out[0]?.text : out.text) ?? '';
    return { text: text.trim(), inferenceMs };
  },
};

export type PhonemeWorkerApi = typeof api;
Comlink.expose(api);
