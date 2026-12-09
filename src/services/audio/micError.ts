/** แปลง error ของ getUserMedia / MediaRecorder เป็นข้อความภาษาไทยที่บอกวิธีแก้ */
export function micErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const detail = err instanceof Error ? err.message : String(err);

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'เบราว์เซอร์ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน กดไอคอนแม่กุญแจข้างแถบที่อยู่เว็บ แล้วตั้งค่าไมโครโฟนเป็น "อนุญาต" จากนั้นรีเฟรชหน้านี้';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'ไม่พบไมโครโฟนในเครื่อง ลองเสียบหูฟังหรือไมค์ แล้วเลือกอุปกรณ์รับเสียงในการตั้งค่าของระบบ';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'เปิดไมโครโฟนไม่ได้ อาจมีแอปอื่นใช้อยู่ (เช่น Zoom, Teams) ปิดแอปนั้นแล้วลองใหม่';
    case 'SecurityError':
      return 'ใช้ไมโครโฟนได้เฉพาะหน้าเว็บที่เปิดผ่าน https หรือ localhost เท่านั้น';
    default:
      return `อัดเสียงไม่สำเร็จ: ${detail}`;
  }
}
