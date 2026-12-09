import { describe, expect, it } from 'vitest';
import { micErrorMessage } from './micError';

const err = (name: string, message = '') => Object.assign(new Error(message), { name });

describe('micErrorMessage', () => {
  it('ปฏิเสธสิทธิ์ไมค์ → ข้อความภาษาไทยบอกวิธีเปิด', () => {
    const msg = micErrorMessage(err('NotAllowedError'));
    expect(msg).toContain('ไมโครโฟน');
    expect(msg).toContain('อนุญาต');
  });

  it('ไม่พบไมค์ / ไมค์ถูกใช้อยู่ / ไม่ใช่ https', () => {
    expect(micErrorMessage(err('NotFoundError'))).toContain('ไม่พบ');
    expect(micErrorMessage(err('NotReadableError'))).toContain('แอปอื่น');
    expect(micErrorMessage(err('SecurityError'))).toContain('https');
  });

  it('error อื่นแสดงรายละเอียดเดิมต่อท้าย', () => {
    expect(micErrorMessage(err('Whatever', 'boom'))).toContain('boom');
    expect(micErrorMessage('plain')).toContain('plain');
  });
});
