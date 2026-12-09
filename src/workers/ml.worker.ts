/// <reference lib="webworker" />
import './installHfProxy'; // ต้องอยู่ก่อน import kokoro-js
import * as Comlink from 'comlink';
import { KokoroTTS } from 'kokoro-js';
import type { HubProgressEvent } from '@/services/tts/progress';
import type { TtsAudio, TtsDevice, TtsVoice } from '@/services/tts/types';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let tts: KokoroTTS | null = null;
let loadedDevice: TtsDevice | null = null;

type KokoroVoice = NonNullable<Parameters<KokoroTTS['generate']>[1]>['voice'];

const api = {
  /** โหลด Kokoro (ครั้งแรกดาวน์โหลด ครั้งต่อไปเบราว์เซอร์ใช้แคช) */
  async loadTts(device: TtsDevice, onEvent: (e: HubProgressEvent) => void): Promise<void> {
    if (tts && loadedDevice === device) return;
    tts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: 'q8',
      device,
      progress_callback: (e: unknown) => onEvent(e as HubProgressEvent),
    });
    loadedDevice = device;
    onEvent({ status: 'ready' });
  },

  isReady(): boolean {
    return tts !== null;
  },

  listVoices(): TtsVoice[] {
    if (!tts) return [];
    return Object.entries(tts.voices).map(([id, v]) => ({
      id,
      name: v.name,
      language: v.language,
      gender: v.gender,
    }));
  },

  async generate(text: string, voice: string, speed: number): Promise<TtsAudio> {
    if (!tts) throw new Error('ยังไม่ได้โหลดโมเดล TTS');
    const out = await tts.generate(text, { voice: voice as KokoroVoice, speed });
    const audio = out.audio;
    return Comlink.transfer({ audio, sampleRate: out.sampling_rate }, [audio.buffer]);
  },
};

export type MlWorkerApi = typeof api;
Comlink.expose(api);
