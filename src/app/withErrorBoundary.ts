import { createElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import { RouteError } from './RouteError';

/**
 * ห่อ route ลูกด้วย route ที่ไม่มี path และมี errorElement
 * อย่าวาง errorElement ไว้ที่ route ที่ใช้ lazy เอง: เมื่อ lazy โหลดไม่สำเร็จ (เน็ตหลุด/ไฟล์ chunk เปลี่ยนหลัง deploy)
 * react-router 7.18 จะไม่แสดง errorElement นั้น ได้แต่เมนูกับพื้นที่ว่างเปล่า (ลองกับเบราว์เซอร์จริงแล้ว)
 * แต่ถ้าอยู่ที่ route แม่ที่ไม่มี path จะแสดงในกรอบ Layout ได้ถูกต้อง และคุมข้อผิดพลาดของทุกหน้าลูกด้วย
 */
export function withErrorBoundary(children: RouteObject[]): RouteObject[] {
  return [{ errorElement: createElement(RouteError), children }];
}
