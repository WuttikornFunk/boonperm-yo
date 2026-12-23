import { useEffect, useMemo, useRef, useState } from 'react';
import { worlds } from '@/content/loader';
import { db, recordWeakSpots } from '@/db';
import { AudioRecorder, MAX_RECORD_MS } from '@/services/audio/record';
import type { RecordingResult } from '@/services/audio/record';
import { micErrorMessage } from '@/services/audio/micError';
import { playPcm, unlockAudio } from '@/services/audio/play';
import { getScoringEngine } from '@/services/scoring/local/engine';
import type { ScoringEngine } from '@/services/scoring/local/engine';
import type { ScorerResult } from '@/services/scoring/local/scorer';
import { KokoroTtsEngine } from '@/services/tts/kokoro';
import type { TtsProgress } from '@/services/tts/types';
import { DebugPanel } from './practice/DebugPanel';
import type { Timings } from './practice/DebugPanel';
import { ModelGate } from './practice/ModelGate';
import { ResultView } from './practice/ResultView';
import { collectPracticeItems, emptyReason, hasSpeakableText, weakSpotKeys } from './practice/view';

interface Attempt {
  n: number;
  result: ScorerResult;
  reference: string;
}

const loadTimings = (e: ScoringEngine): Timings => ({
  modelLoadSec: e.modelLoadSec,
  lexFetchMs: e.lexTimings.fetchMs,
  lexParseMs: e.lexTimings.parseMs,
});

/** โหมดฝึกอิสระ (#14): เลือกประโยคจากบทเรียนหรือพิมพ์เอง ฟังต้นแบบ อัดเสียง แล้วดูคะแนนรายคำ */
export function PracticePage() {
  // engine อยู่ตลอดอายุแท็บ (#33): ออกจากหน้านี้แล้วโมเดลยังอยู่ ไม่ต้องโหลดใหม่
  const engine = getScoringEngine();
  const tts = useRef<KokoroTtsEngine | null>(null);
  tts.current ??= new KokoroTtsEngine();
  const recorder = useRef<AudioRecorder | null>(null);
  recorder.current ??= new AudioRecorder();

  const modelAudio = useRef<{ text: string; audio: Float32Array; sampleRate: number } | null>(null);
  const myAudio = useRef<Float32Array | null>(null);
  const recordedFor = useRef('');

  const items = useMemo(() => collectPracticeItems(worlds), []);
  const [pickedId, setPickedId] = useState('');
  const [text, setText] = useState('Please call Stella.');
  const [ready, setReady] = useState(() => engine.isReady());
  const [modelLoading, setModelLoading] = useState(() => engine.isLoading());
  const [progress, setProgress] = useState<TtsProgress | null>(null);
  const [ttsReady, setTtsReady] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [hasMyAudio, setHasMyAudio] = useState(false);
  const [timings, setTimings] = useState<Timings>(() => (engine.isReady() ? loadTimings(engine) : {}));

  useEffect(() => {
    // ไม่ dispose โมเดลให้คะแนน (เป็นของทั้งแท็บ) ทิ้งเฉพาะของที่เป็นของหน้านี้
    const t = tts.current!;
    const rec = recorder.current!;
    return () => {
      t.dispose();
      rec.dispose();
    };
  }, []);

  useEffect(() => {
    // กลับเข้าหน้านี้ระหว่างที่การโหลดที่ผู้ใช้กดไว้ยังไม่เสร็จ: เกาะความคืบหน้าต่อ ไม่เริ่มดาวน์โหลดใหม่
    // (ถ้าไม่ได้กำลังโหลด จะไม่เริ่มโหลดเอง) ใน StrictMode effect รันสองรอบ แต่มีผู้ฟังที่ active แค่ตัวเดียว
    if (!engine.isLoading()) {
      // การโหลดอาจจบ (สำเร็จหรือล้มเหลว) ระหว่าง render แรกกับตอน effect ทำงาน: ปรับ state ให้ตรงกับ engine
      // ไม่งั้น modelLoading ค้างเป็น true และกดปุ่มไม่ได้ (ยังไม่เริ่มโหลดเอง)
      setModelLoading(false);
      if (engine.isReady()) {
        setReady(true);
        setTimings((t) => ({ ...t, ...loadTimings(engine) }));
      }
      return;
    }
    let active = true;
    engine
      .load({ onProgress: (p) => active && setProgress(p) })
      .then(() => {
        if (!active) return;
        setReady(true);
        setTimings((t) => ({ ...t, ...loadTimings(engine) }));
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (active) setModelLoading(false);
      });
    return () => {
      active = false;
    };
  }, [engine]);

  const busy = busyLabel !== null;
  const noText = !hasSpeakableText(text);

  async function run(label: string, fn: () => Promise<void>, mic = false) {
    setError(null);
    setBusyLabel(label);
    try {
      await fn();
    } catch (e) {
      setError(mic ? micErrorMessage(e) : e instanceof Error ? e.message : String(e));
    } finally {
      setBusyLabel(null);
    }
  }

  const onLoad = () =>
    run('กำลังโหลดโมเดล…', async () => {
      setModelLoading(true);
      try {
        await engine.load({ onProgress: setProgress });
        setReady(true);
        setTimings((t) => ({ ...t, ...loadTimings(engine) }));
      } finally {
        setModelLoading(false);
      }
    });

  const onListen = () =>
    run('กำลังสร้างเสียงต้นแบบ…', async () => {
      unlockAudio(); // ต้องทำก่อน await ใดๆ (iOS Safari ผูกการเล่นเสียงกับจังหวะที่ผู้ใช้กด)
      if (!ttsReady) {
        await tts.current!.load({
          device: 'wasm',
          onProgress: (p) => setBusyLabel(`กำลังโหลดโมเดลเสียงต้นแบบ… ${p.pct.toFixed(0)}%`),
        });
        setTtsReady(true);
      }
      let m = modelAudio.current;
      if (!m || m.text !== text) {
        const out = await tts.current!.speak(text, { voice: 'af_heart' });
        m = { text, audio: out.audio, sampleRate: out.sampleRate };
        modelAudio.current = m;
      }
      await playPcm(m.audio, m.sampleRate);
    });

  const onPlayMine = () =>
    run('กำลังเล่นเสียงของคุณ…', async () => {
      unlockAudio();
      if (myAudio.current) await playPcm(myAudio.current, 16000);
    });

  const onMicStart = () =>
    run(
      'กำลังเริ่มอัด…',
      async () => {
        recordedFor.current = text;
        await recorder.current!.start({ onLimit: () => void onMicStop() });
        setRecording(true);
      },
      true,
    );

  async function onMicStop() {
    setRecording(false);
    await run(
      'กำลังให้คะแนน…',
      async () => {
        let rec: RecordingResult;
        try {
          rec = await recorder.current!.stop();
        } catch (e) {
          throw new Error(micErrorMessage(e)); // เฉพาะขั้นอัดเสียงเท่านั้นที่ใช้ข้อความเรื่องไมค์
        }
        myAudio.current = rec.audio;
        setHasMyAudio(true);
        const reference = recordedFor.current;
        const t0 = performance.now();
        let result: ScorerResult;
        try {
          result = await engine.scorer.assess(rec.audio, reference);
        } catch (e) {
          // เช่น worker หน่วยความจำไม่พอบนมือถือ ต้องไม่ถูกเข้าใจว่าเป็นปัญหาไมค์
          throw new Error(`ให้คะแนนไม่สำเร็จ: ${e instanceof Error ? e.message : String(e)}`);
        }
        const totalMs = performance.now() - t0;
        setAttempt((a) => ({ n: (a?.n ?? 0) + 1, result, reference }));
        setTimings((t) => ({
          ...t,
          inferenceMs: result.inferenceMs,
          assessMs: Math.max(0, totalMs - result.inferenceMs),
          audioSec: rec.durationSec,
          heard: result.heard,
        }));
        if (emptyReason(result) === null) {
          try {
            await recordWeakSpots(db, weakSpotKeys(result.words));
          } catch {
            // บันทึกจุดอ่อนไม่สำเร็จ ไม่ควรทำให้ผลคะแนนหายไปด้วย
          }
        }
      },
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">ฝึกพูด</h1>
      <p className="text-sm text-slate-400">
        เลือกประโยคจากบทเรียนหรือพิมพ์เอง ฟังต้นแบบ แล้วอัดเสียงของคุณ ระบบจะให้คะแนนรายคำ (ประมวลผลในเครื่อง เสียงไม่ถูกส่งออกไปไหน)
      </p>

      {!ready ? (
        <ModelGate loading={modelLoading} progress={progress} onLoad={() => void onLoad()} />
      ) : (
        <>
          <div className="space-y-2">
            <select
              className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm"
              value={pickedId}
              disabled={busy || recording}
              onChange={(e) => {
                setPickedId(e.target.value);
                const it = items.find((i) => i.id === e.target.value);
                if (it) setText(it.text);
              }}
            >
              <option value="">— เลือกจากบทเรียน —</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.kind === 'word' ? 'คำ' : 'ประโยค'}: {i.text}
                  {i.th ? ` — ${i.th}` : ''}
                </option>
              ))}
            </select>
            <input
              className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-lg"
              value={text}
              disabled={busy || recording}
              placeholder="หรือพิมพ์ประโยคภาษาอังกฤษที่ต้องการฝึก"
              onChange={(e) => {
                setText(e.target.value);
                setPickedId('');
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button className="rounded bg-emerald-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={() => void onListen()} disabled={busy || recording || noText}>
              ▶ ฟังต้นแบบ
            </button>
            {!recording ? (
              <button className="rounded bg-rose-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={() => void onMicStart()} disabled={busy || noText}>
                ● อัดเสียง
              </button>
            ) : (
              <button className="rounded bg-slate-600 px-4 py-2 font-semibold" onClick={() => void onMicStop()}>
                ■ หยุดและให้คะแนน
              </button>
            )}
            <button className="rounded border border-slate-600 px-4 py-2 disabled:opacity-50" onClick={() => void onPlayMine()} disabled={busy || recording || !hasMyAudio}>
              ฟังเสียงของฉัน
            </button>
            <span className="text-xs text-slate-400">อัดได้ไม่เกิน {MAX_RECORD_MS / 1000} วินาที</span>
            {busy && <span className="text-sm text-slate-300">{busyLabel}</span>}
          </div>
          {!ttsReady && <p className="text-xs text-slate-500">กด “ฟังต้นแบบ” ครั้งแรกจะโหลดโมเดลเสียงต้นแบบเพิ่มด้วย (ไม่ทราบขนาดแน่ชัด ควรใช้ Wi-Fi)</p>}
          {text.trim() !== '' && noText && <p className="text-xs text-amber-300">ต้องมีตัวอักษรภาษาอังกฤษหรือตัวเลขอย่างน้อยหนึ่งตัวจึงจะให้คะแนนได้</p>}
        </>
      )}

      {error && <div className="rounded border border-red-700 bg-red-950 p-3 text-sm text-red-200">{error}</div>}

      {attempt && <ResultView key={attempt.n} result={attempt.result} reference={attempt.reference} />}

      <DebugPanel timings={timings} />
    </section>
  );
}
