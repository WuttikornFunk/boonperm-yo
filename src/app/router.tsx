import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { MapPage } from '@/pages/MapPage';
import { MePage } from '@/pages/MePage';
import { SettingsPage } from '@/pages/SettingsPage';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <MapPage /> },
      { path: '/me', element: <MePage /> },
      { path: '/settings', element: <SettingsPage /> },
    ],
  },
]);
