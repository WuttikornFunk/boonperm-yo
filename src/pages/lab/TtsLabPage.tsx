import { useMemo, useRef, useState } from 'react';
import { KokoroTtsEngine } from '@/services/tts/kokoro';
import { audioDurationSec, realTimeFactor } from '@/services/tts/metrics';
import type { TtsDevice, TtsProgress, TtsVoice } from '@/services/tts/types';
import { playPcm } from '@/services/audio/play';
import { LabNav } from './LabNav';

const DEFAULT_VOICES = ['af_heart', 'am_michael', 'bf_emma', 'bm_george'];

export function TtsLabPage() {
  const engine = useRef<KokoroTtsEngine | null>(null);
  engine.current ??= new KokoroTtsEngine();

  const [device, setDevice] = useState<TtsDevice>('wasm');
  const [progress, setProgress] = useState<TtsProgress | null>(null);
  const [ready, setReady] = useState(false);
  const [voices, setVoices] = useState<TtsVoice[]>([]);
  const [voice, setVoice] = useState('af_heart');
  const [speed, setSpeed] = useState(1);
  const [text, setText] = useState('I need to check the code.');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<string[]>([]);

  const voiceOptions = useMemo(
    () => (voices.length ? voices.map((v) => ({ id: v.id, label: `${v.id} · ${v.language} · ${v.gender}` })) : DEFAULT_VOICES.map((id) => ({ id, label: id }))),
    [voices],
  );

  const log = (line: string) => setStats((s) => [line, ...s].slice(0, 20));

  async function onLoad() {
    setError(null);
    setBusy(true);
    const t0 = performance.now();
    try {
      await engine.current!.load({ device, onProgress: setProgress });
      setVoices(await engine.current!.listVoices());
      setReady(true);
      log(`โหลดโมเดล (${device}) ใช้เวลา ${((performance.now() - t0) / 1000).toFixed(1)} วินาที`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onPlay() {
    setError(null);
    setBusy(true);
    try {
      const t0 = performance.now();
      const out = await engine.current!.speak(text, { voice, speed });
      const gen = (performance.now() - t0) / 1000;
      const dur = audioDurationSec(out.audio.length, out.sampleRate);
      log(`${voice}: สร้าง ${gen.toFixed(2)}s / เสียงยาว ${dur.toFixed(2)}s / RTF ${realTimeFactor(gen, dur).toFixed(2)}`);
      await playPcm(out.audio, out.sampleRate);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <LabNav />
      <h1 className="text-2xl font-bold">ห้องทดลอง: Kokoro TTS</h1>
      <p className="text-sm text-slate-400">
        Spike สำหรับ issue #8 — ทดสอบว่า Kokoro รันใน Web Worker ได้ ฟังเสียง 4 แบบ แล้วบันทึกผลที่ docs/decisions/001-tts-voices.md
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <select className="rounded bg-slate-800 p-2" value={device} onChange={(e) => setDevice(e.target.value as TtsDevice)} disabled={ready || busy}>
          <option value="wasm">wasm (ใช้ได้ทุกเครื่อง)</option>
          <option value="webgpu">webgpu (เร็วกว่าถ้ารองรับ)</option>
        </select>
        <button className="rounded bg-emerald-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onLoad} disabled={ready || busy}>
          {ready ? 'โหลดแล้ว' : 'โหลดโมเดล (~90 MB)'}
        </button>
      </div>

      {progress && (
        <div>
          <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
            <div className="h-2 bg-emerald-500 transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
          <div className="mt-1 text-sm text-slate-400">{progress.label} ({progress.pct}%)</div>
        </div>
      )}

      <textarea className="w-full rounded bg-slate-800 p-3" rows={3} value={text} onChange={(e) => setText(e.target.value)} />

      <div className="flex flex-wrap items-center gap-3">
        <select className="rounded bg-slate-800 p-2" value={voice} onChange={(e) => setVoice(e.target.value)}>
          {voiceOptions.map((v) => (
            <option key={v.id} value={v.id}>{v.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          ความเร็ว {speed.toFixed(2)}
          <input type="range" min={0.5} max={1.5} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <button className="rounded bg-sky-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onPlay} disabled={!ready || busy || !text.trim()}>
          ▶ เล่นเสียง
        </button>
      </div>

      {error && <div className="rounded border border-red-700 bg-red-950 p-3 text-sm text-red-200">{error}</div>}

      {stats.length > 0 && (
        <ul className="space-y-1 rounded border border-slate-800 p-3 font-mono text-xs text-slate-300">
          {stats.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
