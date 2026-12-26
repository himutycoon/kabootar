import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { initAnalytics } from './lib/analytics';
import AppToaster from './components/AppToaster';
import ReferralLink from './pages/ReferralLink';
import { Capacitor } from '@capacitor/core';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ServiceAreaProvider } from './context/ServiceAreaContext';
import Onboarding from './components/Onboarding';
import Layout from './components/Layout';
import SplashScreen from './components/SplashScreen';
import Dashboard from './pages/Dashboard';
const LoginPage = lazy(() => import('./pages/LoginPage'));
const TripsPage = lazy(() => import('./pages/TripsPage'));
const ParcelsPage = lazy(() => import('./pages/ParcelsPage'));
const ChatListPage = lazy(() => import('./pages/ChatListPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ReferPage = lazy(() => import('./pages/ReferPage'));
const MyParcelsPage = lazy(() => import('./pages/MyParcelsPage'));
const KYCPage = lazy(() => import('./pages/KYCPage'));
const CompleteProfilePage = lazy(() => import('./pages/CompleteProfilePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const DeleteAccountPage = lazy(() => import('./pages/DeleteAccountPage'));
// The landing page (3D and scroll animation) is only for website visitors; the Android app never loads it
const LandingPage = lazy(() => import('./pages/LandingPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const AssistantBubble = lazy(() => import('./components/assistant/AssistantBubble'));
import { handleBackOverlay } from './lib/backStack';
import { setPushNavigator } from './lib/pushNotifications';
import KabutarLoader from './components/KabutarLoader';

const PrivateRoute = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  return user ? children : <Navigate to="/login" state={{ from: location.pathname }} replace />;
};

const PublicOnlyRoute = ({ children }) => {
  const { user } = useAuth();
  return !user ? children : <Navigate to="/app" replace />;
};

// Smart gate at "/":
//   - Native APK (Capacitor): skip marketing page, go straight to the app
//   - Web browser: always show the landing page regardless of login state
function LandingGate() {
  if (Capacitor.isNativePlatform()) return <Navigate to="/app" replace />;
  // The bubble is a sibling of the page, outside the landing's animated sections
  return (
    <>
      <LandingPage />
      <Suspense fallback={null}><AssistantBubble context="landing" desktop={window.innerWidth >= 1024}
        showAfterScroll={window.innerWidth >= 1024 ? 0 : Math.round(window.innerHeight * 0.9)} /></Suspense>
    </>
  );
}

// App Links: a kabutar.in link tapped elsewhere (WhatsApp, a share card, a referral)
// opens the app; go to that screen. Covers a cold start (launch URL) and a running app.
function DeepLinkHandler() {
  const navigate = useNavigate();
  const navRef = useRef(navigate);
  useEffect(() => { navRef.current = navigate; }, [navigate]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let handle = null;
    let cancelled = false;
    // On a cold start the launch URL and the open event can both report the same link
    let lastUrl = '';
    let lastAt = 0;
    const open = (url) => {
      if (!url || (url === lastUrl && Date.now() - lastAt < 3000)) return;
      lastAt = Date.now();
      try {
        const u = new URL(url);
        if (!/^(www\.)?kabutar\.in$/i.test(u.hostname)) return; // e.g. Firebase auth on app.kabutar.in
        lastUrl = url;
        const path = (u.pathname || '/') + u.search;
        navRef.current(path === '/' ? '/app' : path, { replace: false });
      } catch { /* not a URL */ }
    };
    import('@capacitor/app').then(async ({ App }) => {
      if (cancelled) return;
      const launch = await App.getLaunchUrl().catch(() => null);
      open(launch?.url);
      const h = await App.addListener('appUrlOpen', (e) => open(e.url));
      if (cancelled) h.remove(); else handle = h;
    });
    return () => { cancelled = true; handle?.remove(); };
  }, []);
  return null;
}

// Handles Android hardware back button via React Router
function AndroidBackHandler() {
  const navigate  = useNavigate();
  const location  = useLocation();

  // Read the *current* route inside one long-lived listener. (Re-registering per
  // route raced with the async import: the listener for "/" was added after its
  // cleanup ran, never got removed, and made back exit the app on every screen.)
  const pathRef = useRef(location.pathname);
  const navRef  = useRef(navigate);
  useEffect(() => { pathRef.current = location.pathname; navRef.current = navigate; }, [location.pathname, navigate]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let handle = null;
    let cancelled = false;

    import('@capacitor/app').then(({ App }) => {
      // /login is not a root: back from login returns to the screen that asked you to sign in
      const ROOT_PATHS = ['/', '/app'];
      App.addListener('backButton', () => {
        // An open sheet/dialog takes the back press first
        if (handleBackOverlay()) return;
        if (ROOT_PATHS.includes(pathRef.current)) { App.exitApp(); return; }
        // Go back in history; if this screen was opened directly, go Home instead
        const idx = window.history.state?.idx ?? 0;
        if (idx > 0) navRef.current(-1);
        else navRef.current('/app', { replace: true });
      }).then(h => { if (cancelled) h.remove(); else handle = h; });
    });

    return () => { cancelled = true; handle?.remove(); };
  }, []);

  return null;
}

// Lets a tapped notification navigate inside the app without a page reload
function PushNavBridge() {
  const navigate = useNavigate();
  useEffect(() => { setPushNavigator(navigate); return () => setPushNavigator(null); }, [navigate]);
  return null;
}

function AppRoutes() {
  return (
    <>
      <AndroidBackHandler />
      <DeepLinkHandler />
      <PushNavBridge />
      <Suspense fallback={<KabutarLoader fullPage text={null} />}>
      <Routes>
        {/* Landing page at root — smart gate: guests see landing, users go to /app */}
        <Route path="/" element={<LandingGate />} />
        <Route path="/login" element={<PublicOnlyRoute><LoginPage /><Suspense fallback={null}><AssistantBubble context="login" top={window.innerWidth < 1024} lifted /></Suspense></PublicOnlyRoute>} />
        <Route element={<Layout />}>
          <Route path="/app" element={<Dashboard />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/parcels" element={<ParcelsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/messages" element={<PrivateRoute><ChatListPage /></PrivateRoute>} />
          <Route path="/chat/:userId" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
          <Route path="/profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
          <Route path="/refer" element={<PrivateRoute><ReferPage /></PrivateRoute>} />
          <Route path="/my-parcels" element={<PrivateRoute><MyParcelsPage /></PrivateRoute>} />
          <Route path="/kyc" element={<PrivateRoute><KYCPage /></PrivateRoute>} />
        </Route>
        <Route path="/r/:code" element={<ReferralLink />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/complete-profile" element={<CompleteProfilePage />} />
        <Route path="/delete-account" element={<DeleteAccountPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
      </Suspense>
    </>
  );
}

// Starts website analytics once (page views on route changes are recorded by GA4 itself)
function RouteTracker() {
  useEffect(() => { initAnalytics(); }, []);
  return null;
}

export default function App() {
  const isNative = Capacitor.isNativePlatform();

  const [splashDone, setSplashDone] = useState(() => {
    if (!isNative) return true; // web browser: skip splash entirely
    if (import.meta.env.DEV) {
      if (sessionStorage.getItem('kabutar_splash_shown')) return true;
      sessionStorage.setItem('kabutar_splash_shown', '1');
    }
    return false;
  });

  // After the orange splash, switch the Android status bar to match the white
  // app top bar (dark icons). Older Android versions also honour the colour.
  useEffect(() => {
    if (!isNative || !splashDone) return;
    import('@capacitor/status-bar').then(({ StatusBar, Style }) => {
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
    }).catch(() => {});
  }, [isNative, splashDone]);

  // Show onboarding once on very first launch (APK only)
  const [onboardingDone, setOnboardingDone] = useState(
    () => !isNative || !!localStorage.getItem('kabutar_onboarded')
  );

  return (
    <>
      {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
      {splashDone && !onboardingDone && (
        <Onboarding onDone={() => setOnboardingDone(true)} />
      )}

      <BrowserRouter>
        <RouteTracker />
        <AuthProvider>
        <ServiceAreaProvider>
          <AppRoutes />
          <AppToaster />
        </ServiceAreaProvider>
        </AuthProvider>
      </BrowserRouter>
    </>
  );
}
