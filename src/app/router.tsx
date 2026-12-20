import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { MapPage } from '@/pages/MapPage';
import { MePage } from '@/pages/MePage';
import { PracticePage } from '@/pages/PracticePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TtsLabPage } from '@/pages/lab/TtsLabPage';
import { RecordLabPage } from '@/pages/lab/RecordLabPage';
import { PhonemeLabPage } from '@/pages/lab/PhonemeLabPage';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <MapPage /> },
      { path: '/practice', element: <PracticePage /> },
      { path: '/me', element: <MePage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/lab/tts', element: <TtsLabPage /> },
      { path: '/lab/record', element: <RecordLabPage /> },
      { path: '/lab/phoneme', element: <PhonemeLabPage /> },
    ],
  },
]);
