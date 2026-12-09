const HF_ORIGIN = 'https://huggingface.co/';

/**
 * แปลง URL ของ huggingface.co ให้ไปผ่านเส้นทาง /hf/ ของเว็บเราเอง (same-origin)
 * URL อื่นคืนค่าเดิม — ทำให้เบราว์เซอร์ไม่ต้องเรียกข้าม origin ไป HF ตรงๆ
 */
export function toProxyUrl(url: string, appOrigin: string): string {
  return url.startsWith(HF_ORIGIN) ? `${appOrigin}/hf/${url.slice(HF_ORIGIN.length)}` : url;
}
