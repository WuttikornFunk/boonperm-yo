import { describe, expect, it } from 'vitest';
import { toProxyUrl } from './hfProxy';

const ORIGIN = 'https://app.example.dev';

describe('toProxyUrl', () => {
  it('เปลี่ยน URL ของ huggingface.co ไปเป็น /hf/ ของเว็บเรา', () => {
    expect(toProxyUrl('https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json', ORIGIN)).toBe(
      `${ORIGIN}/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json`,
    );
  });

  it('คงพารามิเตอร์ query ไว้', () => {
    expect(toProxyUrl('https://huggingface.co/a/b/resolve/main/x.bin?download=true', ORIGIN)).toBe(`${ORIGIN}/hf/a/b/resolve/main/x.bin?download=true`);
  });

  it('URL อื่นไม่ถูกแก้', () => {
    expect(toProxyUrl('https://example.com/x.json', ORIGIN)).toBe('https://example.com/x.json');
    expect(toProxyUrl('https://huggingface.co.evil.com/x', ORIGIN)).toBe('https://huggingface.co.evil.com/x');
  });
});
