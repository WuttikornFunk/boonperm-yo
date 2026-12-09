import { useEffect, useRef, useState } from 'react';
import { LabNav } from './LabNav';
import { AudioRecorder, MAX_RECORD_MS, type RecordingResult } from '@/services/audio/record';
import { micErrorMessage } from '@/services/audio/micError';
import { playPcm } from '@/services/audio/play';

type Status = 'idle' | 'recording' | 'processing';

export function RecordLabPage() {
  const recorder = useRef<AudioRecorder | null>(null);
  recorder.current ??= new AudioRecorder();

  const [status, setStatus] = useState<Status>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const r = recorder.current!;
    return () => r.dispose();
  }, []);

  useEffect(() => {
    if (status !== 'recording') return;
    const id = setInterval(() => setElapsed(recorder.current!.elapsedMs), 100);
    return () => clearInterval(id);
  }, [status]);

  async function finish() {
    setStatus('processing');
    try {
      setResult(await recorder.current!.stop());
    } catch (e) {
      setError(micErrorMessage(e));
    } finally {
      setStatus('idle');
    }
  }

  async function onStart() {
    setError(null);
    setResult(null);
    try {
      await recorder.current!.start({ onLimit: () => void finish() });
      setElapsed(0);
      setStatus('recording');
    } catch (e) {
      setError(micErrorMessage(e));
    }
  }

  async function onPlay() {
    if (!result) return;
    setPlaying(true);
    try {
      await playPcm(result.audio, result.sampleRate);
    } finally {
      setPlaying(false);
    }
  }

  const secs = (elapsed / 1000).toFixed(1);
  const limit = (MAX_RECORD_MS / 1000).toFixed(0);

  return (
    <section className="space-y-4">
      <LabNav />
      <h1 className="text-2xl font-bold">ห้องทดลอง: อัดเสียง</h1>
      <p className="text-sm text-slate-400">
        Issue #9 — อัดเสียงจากไมค์แล้วแปลงเป็น 16 kHz mono (รูปแบบที่โมเดลแยกหน่วยเสียงใช้) อัดได้ไม่เกิน {limit} วินาที
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {status !== 'recording' ? (
          <button className="rounded bg-rose-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onStart} disabled={status === 'processing'}>
            ● เริ่มอัด
          </button>
        ) : (
          <button className="rounded bg-slate-600 px-4 py-2 font-semibold" onClick={() => void finish()}>
            ■ หยุด
          </button>
        )}
        <span className="font-mono text-sm text-slate-300">
          {status === 'recording' && `กำลังอัด ${secs} / ${limit} วินาที`}
          {status === 'processing' && 'กำลังประมวลผลเสียง…'}
        </span>
      </div>

      {error && <div className="rounded border border-red-700 bg-red-950 p-3 text-sm text-red-200">{error}</div>}

      {result && (
        <div className="space-y-3 rounded border border-slate-800 p-3">
          <ul className="font-mono text-xs text-slate-300">
            <li>ความยาว: {result.durationSec.toFixed(2)} วินาที</li>
            <li>จำนวน sample: {result.audio.length.toLocaleString()} ที่ {result.sampleRate} Hz mono</li>
            <li>ระดับเสียงสูงสุด: {result.peak.toFixed(3)}</li>
          </ul>
          {result.peak < 0.01 && (
            <div className="rounded border border-amber-700 bg-amber-950 p-2 text-sm text-amber-200">เสียงเงียบมาก ตรวจว่าเลือกไมค์ถูกตัวและพูดใกล้ไมค์พอ</div>
          )}
          <button className="rounded bg-sky-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onPlay} disabled={playing}>
            ▶ ฟังเสียงที่อัด
          </button>
        </div>
      )}
    </section>
  );
}
