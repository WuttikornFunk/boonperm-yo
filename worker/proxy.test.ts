import { describe, expect, it } from 'vitest';
import { upstreamUrl } from './proxy';

const BASE = 'https://app.example.dev';

describe('upstreamUrl', () => {
  it('แมปเส้นทางของ Kokoro ไปที่ huggingface.co', () => {
    expect(upstreamUrl(`${BASE}/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json`)).toBe(
      'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json',
    );
  });

  it('แมปเส้นทางของโมเดลแยกหน่วยเสียง', () => {
    expect(upstreamUrl(`${BASE}/hf/robg/speako-phoneme-recognizer/resolve/main/onnx/model_quantized.onnx`)).toBe(
      'https://huggingface.co/robg/speako-phoneme-recognizer/resolve/main/onnx/model_quantized.onnx',
    );
  });

  it('ส่งต่อ query string', () => {
    expect(upstreamUrl(`${BASE}/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/af_heart.bin?x=1`)).toBe(
      'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/af_heart.bin?x=1',
    );
  });

  it('ปฏิเสธ repo อื่นและเส้นทางที่ไม่ใช่ resolve', () => {
    expect(upstreamUrl(`${BASE}/hf/other/repo/resolve/main/x`)).toBeNull();
    expect(upstreamUrl(`${BASE}/hf/onnx-community/Kokoro-82M-v1.0-ONNX/api/models`)).toBeNull();
    expect(upstreamUrl(`${BASE}/lab/tts`)).toBeNull();
  });

  it('กัน path traversal', () => {
    expect(upstreamUrl(`${BASE}/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/../../../other/x`)).toBeNull();
  });
});
