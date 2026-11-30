import { lazy, Suspense } from 'react';
import MobileHome from './mobile/MobileHome';
import { useDesktopWeb } from '../hooks/useDesktopWeb';

const DesktopDashboard = lazy(() => import('./desktop/DesktopDashboard'));

// Desktop browsers get the desktop dashboard; the Android app and phone
// browsers get the mobile home screen.
export default function Dashboard() {
  const isDesktopWeb = useDesktopWeb();
  return isDesktopWeb ? <Suspense fallback={null}><DesktopDashboard /></Suspense> : <MobileHome />;
}
