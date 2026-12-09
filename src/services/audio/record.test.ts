import { describe, expect, it } from 'vitest';
import { MAX_RECORD_MS, pickMimeType } from './record';

describe('pickMimeType', () => {
  it('Chrome/Edge: เลือก webm+opus ก่อน', () => {
    expect(pickMimeType(() => true)).toBe('audio/webm;codecs=opus');
  });
  it('Safari: ตกไป mp4', () => {
    expect(pickMimeType((t) => t === 'audio/mp4')).toBe('audio/mp4');
  });
  it('ไม่รองรับสักแบบ → undefined ให้เบราว์เซอร์เลือกเอง', () => {
    expect(pickMimeType(() => false)).toBeUndefined();
  });
});

describe('MAX_RECORD_MS', () => {
  it('จำกัด 15 วินาทีตาม docs/05', () => {
    expect(MAX_RECORD_MS).toBe(15_000);
  });
});
