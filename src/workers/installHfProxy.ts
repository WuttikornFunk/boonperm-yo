import { toProxyUrl } from '@/services/tts/hfProxy';

/**
 * ติดตั้งก่อน import kokoro-js เป็นลำดับแรก (side-effect module)
 * ดักทุก fetch ที่ไป huggingface.co ให้ไปผ่าน /hf/ ของเราแทน
 * จำเป็นเพราะ kokoro-js ฝัง URL ไฟล์เสียงไว้ตายตัว แก้ด้วย env.remoteHost ไม่ครอบคลุม
 */
const nativeFetch = globalThis.fetch.bind(globalThis);
const origin = globalThis.location.origin;

globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  if (typeof input === 'string' || input instanceof URL) {
    return nativeFetch(toProxyUrl(String(input), origin), init);
  }
  const url = toProxyUrl(input.url, origin);
  return nativeFetch(url === input.url ? input : new Request(url, input), init);
}) as typeof fetch;
