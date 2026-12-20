import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { withErrorBoundary } from './withErrorBoundary';
import { MapPage } from '@/pages/MapPage';
import { MePage } from '@/pages/MePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TtsLabPage } from '@/pages/lab/TtsLabPage';
import { RecordLabPage } from '@/pages/lab/RecordLabPage';
import { PhonemeLabPage } from '@/pages/lab/PhonemeLabPage';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    hydrateFallbackElement: <p className="p-6 text-slate-400">กำลังโหลด…</p>,
    children: withErrorBoundary([
      { path: '/', element: <MapPage /> },
      {
        path: '/practice',
        // แยก chunk: หน้านี้พาโค้ดให้คะแนน/เสียงมาด้วย ไม่ควรให้ทุกหน้าโหลดไปด้วย
        lazy: async () => ({ Component: (await import('@/pages/PracticePage')).PracticePage }),
      },
      { path: '/me', element: <MePage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/lab/tts', element: <TtsLabPage /> },
      { path: '/lab/record', element: <RecordLabPage /> },
      { path: '/lab/phoneme', element: <PhonemeLabPage /> },
    ]),
  },
]);
