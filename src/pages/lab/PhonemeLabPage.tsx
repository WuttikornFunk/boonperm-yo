import { useEffect, useMemo, useRef, useState } from 'react';
import { LabNav } from './LabNav';
import { Wav2Vec2PhonemeRecognizer } from '@/services/scoring/wav2vec2';
import { countSymbols } from '@/services/scoring/symbols';
import { KokoroTtsEngine } from '@/services/tts/kokoro';
import { AudioRecorder, MAX_RECORD_MS } from '@/services/audio/record';
import { pcmTo16kMono } from '@/services/audio/resample';
import { micErrorMessage } from '@/services/audio/micError';
import type { TtsProgress } from '@/services/tts/types';

type Source = 'kokoro' | 'mic';

interface Row {
  id: number;
  source: Source;
  reference: string;
  audioSec: number;
  text: string;
  inferenceMs: number;
}

export function PhonemeLabPage() {
  const recognizer = useRef<Wav2Vec2PhonemeRecognizer | null>(null);
  recognizer.current ??= new Wav2Vec2PhonemeRecognizer();
  const tts = useRef<KokoroTtsEngine | null>(null);
  tts.current ??= new KokoroTtsEngine();
  const recorder = useRef<AudioRecorder | null>(null);
  recorder.current ??= new AudioRecorder();

  const [progress, setProgress] = useState<TtsProgress | null>(null);
  const [ready, setReady] = useState(false);
  const [loadSec, setLoadSec] = useState<number | null>(null);
  const [ttsReady, setTtsReady] = useState(false);
  const [text, setText] = useState('Please call Stella.');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    const r = recognizer.current!;
    const t = tts.current!;
    const rec = recorder.current!;
    return () => {
      r.dispose();
      t.dispose();
      rec.dispose();
    };
  }, []);

  const symbols = useMemo(() => countSymbols(rows.map((r) => r.text).join(' ')), [rows]);

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setError(null);
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      setError(micErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const onLoad = () =>
    run(async () => {
      const t0 = performance.now();
      await recognizer.current!.load({ onProgress: setProgress });
      setLoadSec((performance.now() - t0) / 1000);
      setReady(true);
    });

  async function addRow(source: Source, audio16k: Float32Array) {
    const r = await recognizer.current!.recognize(audio16k);
    setRows((prev) => [
      { id: Date.now(), source, reference: text, audioSec: audio16k.length / 16000, text: r.text, inferenceMs: r.inferenceMs },
      ...prev,
    ]);
  }

  const onKokoro = () =>
    run(async () => {
      if (!ttsReady) {
        await tts.current!.load({ device: 'wasm' });
        setTtsReady(true);
      }
      const out = await tts.current!.speak(text, { voice: 'af_heart' });
      await addRow('kokoro', await pcmTo16kMono(out.audio, out.sampleRate));
    });

  const onMicStart = () =>
    run(async () => {
      await recorder.current!.start({ onLimit: () => void onMicStop() });
      setRecording(true);
    });

  async function onMicStop() {
    setRecording(false);
    await run(async () => {
      const rec = await recorder.current!.stop();
      await addRow('mic', rec.audio);
    });
  }

  return (
    <section className="space-y-4">
      <LabNav />
      <h1 className="text-2xl font-bold">ห้องทดลอง: แยกหน่วยเสียง</h1>
      <p className="text-sm text-slate-400">
        Issue #10 — รันโมเดล wav2vec2 แยกหน่วยเสียง (IPA) ในเบราว์เซอร์ ไฟล์ ~355 MB ครั้งแรกใช้เวลาโหลดนาน ครั้งต่อไปใช้แคช
      </p>

      <div className="space-y-2 rounded border border-slate-800 p-3">
        <button className="rounded bg-sky-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onLoad} disabled={busy || ready}>
          {ready ? 'โหลดโมเดลแล้ว' : 'โหลดโมเดลแยกหน่วยเสียง'}
        </button>
        {progress && !ready && (
          <div className="text-sm text-slate-300">
            {progress.label} ({progress.pct.toFixed(0)}%)
          </div>
        )}
        {loadSec !== null && <div className="font-mono text-xs text-slate-300">โหลดโมเดลใช้เวลา {loadSec.toFixed(1)} วินาที</div>}
      </div>

      <label className="block text-sm">
        ประโยคอ้างอิง (ใช้สร้างเสียง Kokoro และบันทึกไว้เทียบกับผลลัพธ์)
        <input className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-2" value={text} onChange={(e) => setText(e.target.value)} />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button className="rounded bg-emerald-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onKokoro} disabled={!ready || busy || recording}>
          สร้างเสียงด้วย Kokoro แล้วจำแนก
        </button>
        {!recording ? (
          <button className="rounded bg-rose-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onMicStart} disabled={!ready || busy}>
            ● อัดเสียงแล้วจำแนก
          </button>
        ) : (
          <button className="rounded bg-slate-600 px-4 py-2 font-semibold" onClick={() => void onMicStop()}>
            ■ หยุดและจำแนก
          </button>
        )}
        <span className="text-xs text-slate-400">อัดได้ไม่เกิน {MAX_RECORD_MS / 1000} วินาที</span>
        {busy && <span className="text-sm text-slate-300">กำลังประมวลผล…</span>}
      </div>

      {error && <div className="rounded border border-red-700 bg-red-950 p-3 text-sm text-red-200">{error}</div>}

      {rows.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold">ผลลัพธ์ดิบ (ใหม่สุดอยู่บน)</h2>
          {rows.map((r) => (
            <div key={r.id} className="rounded border border-slate-800 p-3 text-sm">
              <div className="text-xs text-slate-400">
                {r.source === 'kokoro' ? 'Kokoro' : 'ไมค์'} · อ้างอิง: “{r.reference}” · เสียง {r.audioSec.toFixed(2)} วินาที · inference {(r.inferenceMs / 1000).toFixed(2)} วินาที (RTF {(r.inferenceMs / 1000 / r.audioSec).toFixed(2)})
              </div>
              <div className="mt-1 font-mono text-lg">{r.text || '(ว่าง)'}</div>
            </div>
          ))}
          <h2 className="pt-2 font-semibold">สัญลักษณ์ที่โมเดลคืนมา ({symbols.length} ตัว)</h2>
          <div className="flex flex-wrap gap-2 font-mono text-sm">
            {symbols.map((s) => (
              <span key={s.codePoint} className="rounded bg-slate-800 px-2 py-1" title={s.codePoint}>
                {s.symbol} <span className="text-xs text-slate-400">{s.codePoint} ×{s.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
