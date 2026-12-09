import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

afterEach(() => vi.unstubAllGlobals());

const BASE = 'https://app.example.dev';
const OK_PATH = '/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json';

describe('worker /hf proxy', () => {
  it('ดึงจาก huggingface.co แล้วส่งต่อ body พร้อม header ที่จำเป็น', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('{"a":1}', { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'x=1', etag: '"abc"' } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await worker.fetch(new Request(BASE + OK_PATH));

    expect(fetchMock.mock.calls[0]![0]).toBe('https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"a":1}');
    expect(res.headers.get('etag')).toBe('"abc"');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(res.headers.get('cache-control')).toContain('max-age');
  });

  it('ไม่แคชคำตอบที่เป็น error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 404 })));
    const res = await worker.fetch(new Request(BASE + OK_PATH));
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('ปฏิเสธเส้นทางนอก allowlist และ method ที่ไม่ใช่ GET/HEAD โดยไม่เรียก HF', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await worker.fetch(new Request(BASE + '/hf/evil/repo/resolve/main/x'))).status).toBe(404);
    expect((await worker.fetch(new Request(BASE + OK_PATH, { method: 'POST', body: 'x' }))).status).toBe(405);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
