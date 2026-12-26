import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import KabutarLoader from './KabutarLoader';
import { useState, useEffect, Suspense, lazy } from 'react';
import { Home, Compass, MessageCircle, Bell, Plus, Send, Package, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useActiveDeliveries from '../hooks/useActiveDeliveries';
import { useAuthGate } from '../hooks/useAuthGate';
import api from '../lib/api';
import { getSocket } from '../lib/socket';
// Loaded on first use: the post forms and the desktop header are not needed to show the first screen
const PostTripModal = lazy(() => import('./PostTripModal'));
const PostParcelModal = lazy(() => import('./PostParcelModal'));
const DesktopHeader = lazy(() => import('./desktop/DesktopHeader'));
const AssistantBubble = lazy(() => import('./assistant/AssistantBubble'));
// Screens that show the floating Kabu AI bubble
const KABU_SCREENS = { '/app': 'home', '/explore': 'home', '/messages': 'chat' };
import { useDesktopWeb } from '../hooks/useDesktopWeb';
import { Sheet, ListRow } from './mobile/ui';
import { setBannerHidden } from '../lib/ads';

export default function Layout() {
  const { user } = useAuth();
  const activeDeliveries = useActiveDeliveries(!!user);
  const navigate  = useNavigate();
  const location  = useLocation();
  const authGate  = useAuthGate();

  const [chatUnread,      setChatUnread]      = useState(0);
  const [notifUnread,     setNotifUnread]     = useState(0);
  const [postSheet,       setPostSheet]       = useState(false);
  const [showTripModal,   setShowTripModal]   = useState(false);
  const [showParcelModal, setShowParcelModal] = useState(false);

  useEffect(() => {
    if (!user) { setChatUnread(0); return; }
    const load = () => api.get('/chat/conversations')
      .then(r => setChatUnread(r.data.conversations.reduce((s, c) => s + (c.unreadCount || 0), 0)))
      .catch(() => {});
    load();
    const socket = getSocket();
    socket.on('receive_message', load);
    return () => socket.off('receive_message', load);
  }, [user]);

  useEffect(() => {
    const lastSeen = parseInt(localStorage.getItem('kabutar_alerts_seen') || '0', 10);
    const loadCounts = async () => {
      let total = 0;
      if (user) {
        const nr = await api.get('/notifications/me').catch(() => ({ data: { unread: 0 } }));
        total += nr.data.unread || 0;
      }
      const ar = await api.get('/announcements').catch(() => ({ data: { announcements: [] } }));
      total += (ar.data.announcements || []).filter(a => new Date(a.createdAt).getTime() > lastSeen).length;
      setNotifUnread(total);
    };
    loadCounts();
  }, [user]);

  const handleFab = (type) => {
    setPostSheet(false);
    authGate(() => {
      if (type === 'trip') {
        if (user?.kycStatus !== 'verified') {
          import('react-hot-toast').then(({ default: toast }) => toast.error('Verify your identity to post trips'));
          setTimeout(() => navigate('/kyc'), 600);
          return;
        }
        setShowTripModal(true);
      } else {
        setShowParcelModal(true);
      }
    });
  };

  // Landing-page CTAs ("I'm Travelling" / "Send a Parcel") arrive with an intent
  // in router state — open the matching post flow once, then clear the state.
  const intent = location.state?.intent;
  useEffect(() => {
    if (intent !== 'trip' && intent !== 'parcel') return;
    navigate(location.pathname, { replace: true, state: null });
    const t = setTimeout(() => handleFab(intent), 0);
    return () => clearTimeout(t);
  }, [intent]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide the bottom nav while a text field is focused: with the keyboard open,
  // Android resizes the WebView and the fixed nav would float over the content.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const NON_TEXT = ['checkbox', 'radio', 'button', 'submit', 'file', 'date', 'time', 'range', 'color'];
    const isField = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !NON_TEXT.includes(el.type)));
    const onIn  = (e) => { if (isField(e.target)) setTyping(true); };
    const onOut = () => setTimeout(() => setTyping(isField(document.activeElement)), 0);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => { document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); };
  }, []);

  // App ad banner: hide while typing (keyboard) and on screens where it would cover the content
  useEffect(() => { setBannerHidden('typing', typing); }, [typing]);
  useEffect(() => {
    setBannerHidden('screen', /^\/(chat\/|kyc|login|complete-profile)/.test(location.pathname));
  }, [location.pathname]);

  const isDesktopWeb = useDesktopWeb();
  const openAlerts   = () => { localStorage.setItem('kabutar_alerts_seen', Date.now().toString()); setNotifUnread(0); navigate('/notifications'); };
  const openMessages = () => authGate(() => { setChatUnread(0); navigate('/messages'); });

  const postModals = (
    <Suspense fallback={null}>
      {showTripModal && (
        <PostTripModal onClose={() => setShowTripModal(false)} onSuccess={() => setShowTripModal(false)} />
      )}
      {showParcelModal && (
        <PostParcelModal onClose={() => setShowParcelModal(false)} onSuccess={() => setShowParcelModal(false)} />
      )}
    </Suspense>
  );

  // ── Desktop browser shell (the Capacitor app never takes this branch) ──
  if (isDesktopWeb) {
    return (
      <div className="min-h-screen bg-canvas font-inter text-slate-900 antialiased">
        <Suspense fallback={<div className="h-16 border-b border-slate-200 bg-white" />}>
          <DesktopHeader chatUnread={chatUnread} notifUnread={notifUnread}
            onOpenNotifications={openAlerts} onOpenMessages={openMessages} onPost={handleFab} />
        </Suspense>
        <main className="max-w-[1280px] mx-auto px-8 py-8">
          <Suspense fallback={<KabutarLoader fullPage text={null} />}><Outlet /></Suspense>
        </main>
        {KABU_SCREENS[location.pathname] && <Suspense fallback={null}><AssistantBubble desktop context={KABU_SCREENS[location.pathname]} /></Suspense>}
        {postModals}
      </div>
    );
  }

  // ── Mobile app shell (Android app + phone browsers) ──
  const path    = location.pathname;
  const isChat  = path === '/messages' || path.startsWith('/chat');
  const isNotif = path === '/notifications';
  const isMe    = path === '/profile';

  const Count = ({ n }) => n > 0 ? (
    <span className="absolute -top-1 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-kb-500 text-white text-[10px] font-bold leading-[18px] text-center ring-2 ring-white">
      {n > 9 ? '9+' : n}
    </span>
  ) : null;

  const tab = (active) => `relative flex-1 flex flex-col items-center justify-center gap-1 h-full ${active ? 'text-kb-600' : 'text-slate-500'}`;
  const label = (active) => `text-[11px] ${active ? 'font-semibold' : 'font-medium'}`;

  return (
    <div className="min-h-screen bg-canvas font-inter text-slate-900 antialiased">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200"
        style={{ paddingTop: 'env(safe-area-inset-top,0px)' }}>
        <div className="h-14 px-4 flex items-center justify-between">
          <button type="button" onClick={() => navigate('/app')} className="flex items-center" aria-label="Kabutar home">
            <img src="/brand/wordmark.png" alt="Kabutar" className="h-[26px] w-auto" />
          </button>
          {user ? (
            <button type="button" onClick={() => navigate('/profile')} aria-label="Your profile"
              className={`relative w-9 h-9 rounded-full bg-kb-100 flex items-center justify-center ring-2 ${isMe ? 'ring-kb-500' : 'ring-transparent'}`}>
              {activeDeliveries.data?.count > 0 && <span className="absolute -top-0.5 -right-0.5 z-10 w-3 h-3 rounded-full bg-kb-500 border-2 border-white" aria-label="Active deliveries" />}
              {user.profileImage
                ? <img src={user.profileImage} alt="" className="w-full h-full object-cover rounded-full" />
                : <span className="text-kb-700 font-semibold text-sm">{user.name?.[0]?.toUpperCase() || '?'}</span>}
            </button>
          ) : (
            <button type="button" onClick={() => navigate('/login', { state: { from: path } })}
              className="h-9 px-3.5 rounded-lg bg-kb-500 active:bg-kb-600 text-white text-sm font-semibold flex items-center gap-1.5">
              <LogIn size={15} /> Log in
            </button>
          )}
        </div>
      </header>

      {/* Content — padded so nothing hides behind the bottom nav */}
      {/* Extra room on screens with the Kabu button, so it never sits on the last card's buttons */}
      <main style={{ paddingBottom: `calc(env(safe-area-inset-bottom,0px) + ${KABU_SCREENS[path] ? 148 : 84}px + var(--ad-banner-h, 0px))` }}>
        <div key={path} className="animate-fade-in">
          <Suspense fallback={<KabutarLoader fullPage text={null} />}><Outlet /></Suspense>
        </div>
      </main>

      {KABU_SCREENS[path] && <Suspense fallback={null}><AssistantBubble context={KABU_SCREENS[path]} hideButton={typing} /></Suspense>}

      {/* Bottom navigation */}
      <nav className={`fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 ${typing ? 'hidden' : ''}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom,0px)' }} aria-label="Main">
        <div className="h-16 max-w-lg mx-auto flex items-stretch">
          <NavLink to="/app" end className={({ isActive }) => tab(isActive)}>
            {({ isActive }) => <><Home size={22} strokeWidth={isActive ? 2.3 : 1.9} /><span className={label(isActive)}>Home</span></>}
          </NavLink>
          <NavLink to="/explore" className={({ isActive }) => tab(isActive)}>
            {({ isActive }) => <><Compass size={22} strokeWidth={isActive ? 2.3 : 1.9} /><span className={label(isActive)}>Explore</span></>}
          </NavLink>
          <button type="button" onClick={() => authGate(() => setPostSheet(true))} className="flex-1 flex flex-col items-center justify-center gap-1" aria-label="Post a trip or parcel">
            <span className="w-11 h-11 -mt-1 rounded-2xl bg-kb-500 active:bg-kb-600 text-white flex items-center justify-center shadow-[0_4px_12px_-2px_rgba(255,107,10,0.45)]">
              <Plus size={24} strokeWidth={2.4} />
            </span>
            <span className="text-[11px] font-medium text-slate-500 -mt-0.5">Post</span>
          </button>
          <button type="button" onClick={openMessages} className={tab(isChat)}>
            <span className="relative"><MessageCircle size={22} strokeWidth={isChat ? 2.3 : 1.9} /><Count n={chatUnread} /></span>
            <span className={label(isChat)}>Chat</span>
          </button>
          <button type="button" onClick={openAlerts} className={tab(isNotif)}>
            <span className="relative"><Bell size={22} strokeWidth={isNotif ? 2.3 : 1.9} /><Count n={notifUnread} /></span>
            <span className={label(isNotif)}>Alerts</span>
          </button>
        </div>
      </nav>

      {postSheet && (
        <Sheet title="What would you like to do?" onClose={() => setPostSheet(false)}>
          <div className="-mx-4 -my-2 divide-y divide-slate-100">
            <ListRow icon={Send} title="I'm travelling" sub="Post a trip and earn on your journey" onClick={() => handleFab('trip')} />
            <ListRow icon={Package} title="Send a parcel" sub="Find a traveller going your way" onClick={() => handleFab('parcel')} />
          </div>
        </Sheet>
      )}
      {postModals}
    </div>
  );
}
