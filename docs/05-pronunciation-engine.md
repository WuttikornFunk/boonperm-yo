# 05 — ระบบให้คะแนนการออกเสียง (หัวใจของโปรเจกต์)

## 1. ขั้นตอนตั้งแต่ต้นจนจบ

```
[ข้อความเป้าหมาย] "I need to check the code."
        │
        ├─► (1) TTS: Kokoro อ่านให้ฟัง
        │
        ├─► (2) คำอ่านที่ "ควรเป็น": CMUdict → ARPAbet → IPA
        │        need → N IY1 D → n i d
        │
[ผู้เรียนพูด] ─► (3) อัดเสียง: MediaRecorder → decode → mono 16kHz Float32Array
        │
        ├─► (4) ตัดช่วงเงียบหัวท้าย (VAD แบบง่ายจากค่า energy)
        │
        ├─► (5) แยกหน่วยเสียง: wav2vec2 → "aɪ n i t ə tʃ ɛ k ð ə k oʊ"
        │
        ├─► (6) จัดเรียงเทียบกัน (alignment): ที่ควรเป็น vs ที่ได้ยิน
        │        n i d  ←→  n i t   → /d/ ถูกพูดเป็น /t/
        │
        └─► (7) คิดคะแนน: รายหน่วยเสียง → รายคำ → ทั้งประโยค
                 → AssessmentResult (ดูไฟล์ 02)
```

## 2. รายละเอียดแต่ละขั้น

### (1) TTS — Kokoro

```ts
import { KokoroTTS } from 'kokoro-js';
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
  dtype: 'q8',          // ขนาดเล็ก คุณภาพพอ
  device: 'wasm',       // ถ้าเครื่องรองรับให้ลอง 'webgpu'
});
const audio = await tts.generate('I need to check the code.', { voice: 'af_heart' });
const url = URL.createObjectURL(audio.toBlob());
```

- เสียงที่ใช้บ่อย: `af_heart`, `am_michael` (อเมริกัน) และ `bf_emma`, `bm_george` (บริติช) ให้เช็กชื่อเสียงทั้งหมดด้วย `tts.list_voices()`
- **แคชเสียง:** เก็บ Blob ที่สร้างแล้วลง IndexedDB โดยใช้ key เป็น `voice + text` ครั้งต่อไปเล่นได้ทันที
- ปุ่มเล่นช้า: ตั้ง `audio.playbackRate = 0.75`

### (2) คำอ่านมาตรฐาน — CMUdict

- แปลงไฟล์ `cmudict.dict` เป็น JSON `{ "need": ["N IY1 D"], ... }` ด้วยสคริปต์
- **ตาราง ARPAbet → IPA** (39 ตัว) ต้องใช้ชุดสัญลักษณ์เดียวกับที่โมเดลส่งออกมา (ชุดแบบ TIMIT 39 ตัว)

| ARPAbet | IPA | | ARPAbet | IPA | | ARPAbet | IPA |
|---|---|---|---|---|---|---|---|
| AA | ɑ | | EH | ɛ | | OW | oʊ |
| AE | æ | | ER | ɝ | | OY | ɔɪ |
| AH | ʌ / ə | | EY | eɪ | | UH | ʊ |
| AO | ɔ | | IH | ɪ | | UW | u |
| AW | aʊ | | IY | i | | TH | θ |
| AY | aɪ | | DH | ð | | SH | ʃ |
| CH | tʃ | | JH | dʒ | | ZH | ʒ |
| NG | ŋ | | HH | h | | Y | j |
| อื่นๆ (B D F G K L M N P R S T V W Z) | ตัวพิมพ์เล็กตามปกติ (R → ɹ) | | | | | | |

- ตัดเลขบอกการลงเสียงหนัก (0/1/2) ออกก่อนเทียบ แต่เก็บไว้ใช้วิเคราะห์ word stress ในเฟสหลัง
- **ทดสอบก่อนเสมอ:** รันโมเดลกับเสียงจาก Kokoro ของประโยคที่รู้คำตอบ แล้วดูว่าโมเดลใช้สัญลักษณ์อะไรจริง (เช่น `ʤ` หรือ `dʒ`) จากนั้นค่อยปรับตารางให้ตรง
- คำที่ไม่มีใน CMUdict (ชื่อเฉพาะ, ศัพท์ IT ใหม่ๆ) → ใส่คำอ่านเองในไฟล์ `content/lexicon-extra.json`

### (3) อัดเสียง → 16kHz

```ts
async function recordToFloat32(stream: MediaStream, ms: number): Promise<Float32Array> {
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => chunks.push(e.data);
  rec.start();
  await new Promise(r => setTimeout(r, ms));        // ของจริงใช้ปุ่มหยุดหรือ VAD
  rec.stop();
  await new Promise(r => (rec.onstop = r));
  const buf = await new Blob(chunks).arrayBuffer();
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(buf);
  // resample เป็น 16kHz mono
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}
```

- ขอสิทธิ์ไมค์ด้วย `getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })`
- จำกัดความยาวเสียงไว้ไม่เกิน 15 วินาทีต่อครั้ง

### (4) ตัดช่วงเงียบ

คำนวณ RMS เป็นช่วงละ 20ms แล้วตัดส่วนหัวและท้ายที่ RMS ต่ำกว่าเกณฑ์ออก (ตัดเฉพาะหัวท้าย ไม่ตัดช่วงเงียบกลางประโยค) โค้ดอยู่ที่ `src/services/audio/vad.ts` และค่าทั้งหมดอยู่ที่ `VAD` ใน `src/game/config.ts`

1. **พื้นเสียงรบกวน** = RMS ที่ percentile ต่ำ (ค่าเริ่มต้น 10%) ของเฟรมทั้งคลิป
2. **เกณฑ์เริ่มนับเป็นเสียงพูด** = `max(minRms, min(พื้น × 3, RMS สูงสุด × 0.3))` และต้องสูงกว่าเกณฑ์ติดกันอย่างน้อย 3 เฟรม (กันเสียงคลิก)
3. **เกณฑ์ปล่อย** ต่ำกว่าเกณฑ์เริ่มครึ่งหนึ่ง: ขยายขอบออกตราบที่เฟรมถัดไปยังสูงกว่าเกณฑ์ปล่อย เพื่อไม่ตัดต้นคำ/ท้ายคำที่เบาลงเรื่อยๆ
4. **padding** หัว 100 ms ท้าย 250 ms (ท้ายมากกว่า เพราะเสียงท้ายคำ d/z/s เบา และ feedback "อย่ากลืนเสียงท้าย" ต้องได้ยินมัน)
5. ไม่พบเสียงพูด (เงียบ/เบากว่า `minRms`/มีแต่เสียงคลิก) → ไม่ส่งโมเดล แล้วแจ้งผู้ใช้ว่าไม่ได้ยินเสียงพูด

**เหตุผลที่ไม่ใช้ "300 ms แรก" ตั้งเกณฑ์:** ถ้าผู้เรียนพูดทันทีหลังกดอัด ช่วงนั้นคือเสียงพูดไม่ใช่ความเงียบ เกณฑ์จะสูงเกินไปและตัดเสียงพูดทิ้ง การใช้ percentile ต่ำของทั้งคลิปทนต่อกรณีนี้ (ขอแค่มีความเงียบอย่างน้อยราว 10% ของคลิป ถ้าไม่มีเลย เกณฑ์จะถูกจำกัดด้วย RMS สูงสุด × 0.3 จึงไม่ตีเสียงพูดว่าเงียบ)

การตัดมีผลเฉพาะเสียงที่ส่งเข้าโมเดล ไม่ตัดเสียงสำหรับปุ่ม "ฟังเสียงของฉัน" ค่าตัวเลขทั้งหมดเป็นค่าเริ่มต้นที่ต้องปรับเทียบกับไมค์จริง

### (5) แยกหน่วยเสียง — wav2vec2 ในเบราว์เซอร์

```ts
import { pipeline } from '@huggingface/transformers';
const asr = await pipeline('automatic-speech-recognition', 'robg/speako-phoneme-recognizer', {
  dtype: 'q8', device: 'wasm',
});
const { text } = await asr(float32Audio16k);   // "aɪ n i t ə tʃ ɛ k ..." (คั่นคำด้วยช่องว่าง)
```

- รันใน Web Worker เสมอ
- **โมเดลสำรอง** ถ้าตัวนี้ใช้ไม่ได้: `Xenova/wav2vec2-...` หรือโมเดลอื่นในแท็ก `phoneme-recognition` บน Hugging Face (ต้องเป็นไฟล์ ONNX)

### (6) Alignment

ใช้ **Needleman–Wunsch หรือ Levenshtein พร้อม backtrace** เทียบลำดับหน่วยเสียง 2 ชุด

- ค่าปรับ: match = 0, substitution = 1, insertion/deletion = 1
- **ลดโทษคู่เสียงที่ใกล้กัน** (เช่น ɪ/i, ʌ/ə) เหลือ 0.5 เพื่อไม่ให้ใจร้ายเกินไป
- **ตารางคู่เสียงที่คนไทยพลาดบ่อย** ใช้ตอนเขียน feedback:

| ที่ควรเป็น | ที่ได้ยิน | feedback ภาษาไทย |
|---|---|---|
| θ | t / s / f | "เสียง th: เอาปลายลิ้นแตะฟันบนแล้วเป่าลม" |
| ð | d | "th แบบก้อง: ลิ้นแตะฟันบน แล้วเปล่งเสียงออกมา" |
| v | w | "v: ฟันบนแตะริมฝีปากล่าง" |
| ɹ | l | "r: ม้วนลิ้นขึ้น ไม่แตะเพดาน" |
| (ท้ายคำ) d/z/v | หายไป | "อย่ากลืนเสียงท้าย" |
| ʃ | tʃ / s | "sh: ลมยาวต่อเนื่อง ไม่ระเบิด" |

### (7) คิดคะแนน

```
คะแนนหน่วยเสียง: ตรง = 1, ใกล้เคียง = 0.5, ผิด/หาย = 0
คะแนนคำ        = 100 × ค่าเฉลี่ยของหน่วยเสียงในคำ
accuracy       = ค่าเฉลี่ยคะแนนคำ (ถ่วงน้ำหนักตามจำนวนหน่วยเสียง)
completeness   = 100 × (จำนวนคำที่พูด ÷ จำนวนคำทั้งหมด)
overall        = 0.8 × accuracy + 0.2 × completeness
```

ส่วน fluency (ความคล่อง) ยังไม่มีใน engine แบบ local ระยะแรก ใช้ของ Azure ในด่านบอสไปก่อน

**สิ่งที่ต้องปรับเทียบ (calibrate):** โมเดลฝึกมาจากสำเนียงเจ้าของภาษา คะแนนอาจออกมาต่ำเกินจริง ให้เก็บข้อมูลตามข้อ 4 แล้วปรับ threshold ของดาว

## 3. Azure (ด่านบอส)

```ts
import * as sdk from 'microsoft-cognitiveservices-speech-sdk';

const { token, region } = await fetch(`${API}/api/azure-token`, { headers: { 'x-app-secret': SECRET } }).then(r => r.json());
const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(token, region);
speechConfig.speechRecognitionLanguage = 'en-US';

const pa = new sdk.PronunciationAssessmentConfig(
  referenceText,
  sdk.PronunciationAssessmentGradingSystem.HundredMark,
  sdk.PronunciationAssessmentGranularity.Phoneme,
  true,                                   // enableMiscue
);
pa.enableProsodyAssessment = true;        // ถ้ารองรับใน SDK เวอร์ชันที่ใช้

const audioConfig = sdk.AudioConfig.fromWavFileInput(wavFile); // หรือ push stream
const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
pa.applyTo(recognizer);
recognizer.recognizeOnceAsync(result => {
  const r = sdk.PronunciationAssessmentResult.fromResult(result);
  // r.accuracyScore, r.fluencyScore, r.completenessScore, r.pronunciationScore
  // รายละเอียดรายคำ: JSON ใน result.properties (SpeechServiceResponse_JsonResult)
});
```

- แปลงผลให้อยู่ในรูป `AssessmentResult` เดียวกับ engine แบบ local จะได้แสดงผลด้วย UI เดียวกัน
- **ประหยัดโควตา:** เก็บจำนวนวินาทีที่ใช้ไปแล้วไว้ใน `meta` และแสดงแถบ "ใช้ไป X / 300 นาที เดือนนี้"
- ถ้าโควตาหมดหรือเน็ตล่ม → สลับไปใช้ engine แบบ local อัตโนมัติ

## 4. การปรับเทียบและตรวจความแม่นยำ (ทำใน Sprint 1)

1. สร้างชุดทดสอบ 30 ประโยค
2. อัดเสียงตัวเองพูด 2 แบบ: **ตั้งใจพูดให้ถูก** และ **จงใจพูดผิด** (เช่น ไม่ออกเสียงท้าย หรือพูด th เป็น t)
3. ให้คะแนน local engine กับ Azure ทั้งคู่ แล้วเทียบกัน
4. เป้าหมาย:
   - แยกเสียงที่ "ถูก" กับ "จงใจผิด" ออกจากกันได้ชัด (ค่าเฉลี่ยต่างกัน ≥ 20 คะแนน)
   - จับคำที่จงใจพูดผิดได้ ≥ 70%
5. ถ้าไม่ผ่าน → ลองโมเดลอื่น ปรับค่าปรับของ alignment หรือใช้ Azure เป็นตัวหลักแทน

## 5. UI แสดงผล

```
I  need  to  check  the  code.
🟢 🟡    🟢  🟢     🔴   🟢       คะแนน 78  ★★☆

แตะคำสีแดง → "the: ได้ยินเป็น /də/ ควรเป็น /ðə/
             th แบบก้อง: ลิ้นแตะฟันบน แล้วเปล่งเสียงออกมา"
             [▶ ฟังต้นแบบ] [▶ ฟังเสียงเรา] [🎙 ลองคำนี้อีกครั้ง]
```

- สีของคำ: ≥ 85 เขียว, 60–84 เหลือง, < 60 แดง
- ทุกคำที่ได้สีแดงจะถูกบันทึกลง `weakSpots` โดยอัตโนมัติ
