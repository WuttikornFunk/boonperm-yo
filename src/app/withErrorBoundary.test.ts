import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { withErrorBoundary } from './withErrorBoundary';

const Layout = () => createElement('div', null, 'HEADER|', createElement('main', null, createElement(Outlet)));
const failing = async (): Promise<never> => {
  throw new TypeError('Failed to fetch dynamically imported module');
};
const working = async () => ({ Component: () => createElement('p', null, 'PRACTICE-PAGE') });

async function renderAt(lazy: () => Promise<unknown>, steps: string[]): Promise<string> {
  const router = createMemoryRouter(
    [
      {
        element: createElement(Layout),
        hydrateFallbackElement: createElement('p', null, 'HYDRATE-FALLBACK'),
        children: withErrorBoundary([
          { path: '/', element: createElement('p', null, 'HOME') },
          { path: '/practice', lazy: lazy as never },
          { path: '/me', element: createElement('p', null, 'ME') },
        ]),
      },
    ],
    { initialEntries: ['/'] },
  );
  router.initialize();
  try {
    for (const step of steps) {
      await router.navigate(step);
      await new Promise((r) => setTimeout(r, 0));
    }
    return renderToString(createElement(RouterProvider, { router }));
  } finally {
    router.dispose();
  }
}

describe('withErrorBoundary: หน้า lazy โหลดไม่สำเร็จต้องมีข้อความ ไม่ใช่หน้าว่าง', () => {
  it('lazy ล้มเหลว (เน็ตหลุด) → แสดงกล่องข้อผิดพลาดในกรอบ Layout (เมนูยังอยู่)', async () => {
    const html = await renderAt(failing, ['/practice']);
    expect(html).toContain('HEADER|');
    expect(html).toContain('โหลดหน้าใหม่');
    expect(html).not.toContain('<main></main>');
  });

  it('lazy โหลดได้ → แสดงหน้าตามปกติ ไม่มีกล่องข้อผิดพลาด', async () => {
    const html = await renderAt(working, ['/practice']);
    expect(html).toContain('PRACTICE-PAGE');
    expect(html).not.toContain('โหลดหน้าใหม่');
  });

  it('หลังหน้าหนึ่งล้มเหลว ไปหน้าอื่นได้ตามปกติ', async () => {
    const html = await renderAt(failing, ['/practice', '/me']);
    expect(html).toContain('ME');
    expect(html).not.toContain('โหลดหน้าใหม่');
  });
});
