import { createElement, useState, useRef, useEffect, lazy, Suspense } from 'react';
import { auth } from '../lib/firebase';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  PhoneAuthProvider,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowRight, ArrowLeft, Shield, RotateCcw, Edit2, Phone, BadgeCheck, MessageCircle, Star, KeyRound, UserRound, Check } from 'lucide-react';
import { pushBackHandler } from '../lib/backStack';
import LegalModal from '../components/LegalModal';
import LoginMap from '../components/LoginMap';

const isNativeApp = Capacitor.isNativePlatform();
const AssistantBubble = lazy(() => import('../components/assistant/AssistantBubble'));
const STEPS = { HOME: 'home', PHONE: 'phone', OTP: 'otp', NAME: 'name' };
const RESEND_SECS = 30;

export default function LoginPage() {
  const [step, setStep]             = useState(STEPS.HOME);
  const [legalModal, setLegalModal] = useState(null);
  const [phone, setPhone]           = useState('');
  const [otp, setOtp]               = useState(['', '', '', '', '', '']);
  const [name, setName]             = useState('');
  const [loading, setLoading]       = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verified, setVerified]     = useState(false);
  const [idToken, setIdToken]       = useState(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [verificationId, setVerificationId] = useState(null);
  const [confirmResult,  setConfirmResult]  = useState(null);

  const otpRefs     = useRef([]);
  const timerRef    = useRef(null);
  const cancelledRef = useRef(false); // prevents stale callbacks from updating state after "change number"
  const { login }   = useAuth();
  const navigate    = useNavigate();
  const location    = useLocation();

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startResendTimer = () => {
    setResendTimer(RESEND_SECS);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setResendTimer(t => { if (t <= 1) { clearInterval(timerRef.current); return 0; } return t - 1; });
    }, 1000);
  };

  // A short "You're in" check before leaving the sign-in screen
  const redirectAfterLogin = (res) => {
    setVerified(true);
    setTimeout(() => goAfterLogin(res), 900);
  };
  const goAfterLogin = (res) => {
    if (res?.requiresProfileCompletion) navigate('/complete-profile', { replace: true });
    else navigate(location.state?.from || '/', { replace: true });
  };

  const finishLogin = async (token, displayName = null) => {
    try {
      const res = await login(token, displayName);
      if (res.success) redirectAfterLogin(res);
      else if (res.newUser) { setIdToken(token); setName(displayName || ''); setStep(STEPS.NAME); }
      else toast.error(res.message || 'Login failed. Check your connection.');
    } catch { toast.error('Cannot reach server. Check internet.'); }
  };

  // ── Back navigation — goes PHONE→HOME, OTP→PHONE ──────────────────────────
  const handleBack = () => {
    cancelledRef.current = true; // silence any in-flight callbacks
    clearInterval(timerRef.current);
    if (step === STEPS.OTP) {
      setOtp(['', '', '', '', '', '']);
      setVerificationId(null);
      setConfirmResult(null);
      setLoading(false);
      setOtpSending(false);
      setResendTimer(0);
      setStep(STEPS.PHONE);
      // reset cancelled flag after transition so next send works
      setTimeout(() => { cancelledRef.current = false; }, 300);
    } else {
      setStep(STEPS.HOME);
      setPhone('');
      setLoading(false);
      setOtpSending(false);
      setTimeout(() => { cancelledRef.current = false; }, 300);
    }
  };

  // ── Google ─────────────────────────────────────────────────────────────────
  const signInWithGoogle = async () => {
    setGoogleLoading(true);
    try {
      if (isNativeApp) {
        const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
        await GoogleAuth.initialize({
          clientId: '705500228139-epbriuarbpoqhpgb3051efn4kgevidvt.apps.googleusercontent.com',
          scopes: ['profile', 'email'],
          grantOfflineAccess: true,
        });
        const googleUser = await GoogleAuth.signIn();
        const credential = GoogleAuthProvider.credential(googleUser.authentication.idToken);
        const result     = await signInWithCredential(auth, credential);
        const token      = await result.user.getIdToken();
        await finishLogin(token, result.user.displayName);
      } else {
        const provider = new GoogleAuthProvider();
        const result   = await signInWithPopup(auth, provider);
        const token    = await result.user.getIdToken();
        await finishLogin(token, result.user.displayName);
      }
    } catch (err) {
      const cancelled = err.code === 'auth/popup-closed-by-user' || err.message === 'User cancelled.';
      if (!cancelled) toast.error(`Google sign-in: ${err.code || err.message || 'failed'}`);
    } finally { setGoogleLoading(false); }
  };

  // ── Phone OTP ──────────────────────────────────────────────────────────────
  const fullPhone = phone.startsWith('+') ? phone : `+91${phone}`;

  const sendOtp = async () => {
    if (fullPhone.replace(/\D/g, '').length < 12) {
      toast.error('Enter a valid 10-digit mobile number'); return;
    }
    cancelledRef.current = false;
    setLoading(true);
    setOtpSending(true);

    if (isNativeApp) {
      let codeSentHandle = null, autoHandle = null, failedHandle = null;
      const cleanup = () => { codeSentHandle?.remove?.(); autoHandle?.remove?.(); failedHandle?.remove?.(); };
      try {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');

        codeSentHandle = await FirebaseAuthentication.addListener('phoneCodeSent', (ev) => {
          cleanup();
          if (cancelledRef.current) return;
          setVerificationId(ev.verificationId);
          setOtpSending(false);
          setLoading(false);
          setStep(STEPS.OTP);
          startResendTimer();
          setTimeout(() => otpRefs.current[0]?.focus(), 200);
        });

        autoHandle = await FirebaseAuthentication.addListener('phoneVerificationCompleted', (ev) => {
          if (ev.verificationCode && ev.verificationId) {
            cleanup();
            if (cancelledRef.current) return;
            setVerificationId(ev.verificationId);
            setOtp(ev.verificationCode.split(''));
            setOtpSending(false);
            setLoading(false);
            setStep(STEPS.OTP);
            setTimeout(() => verifyNative(ev.verificationId, ev.verificationCode), 300);
          }
        });

        failedHandle = await FirebaseAuthentication.addListener('phoneVerificationFailed', (ev) => {
          cleanup();
          if (cancelledRef.current) return;
          setOtpSending(false);
          setLoading(false);
          toast.error(ev.message || 'Could not send OTP — try again');
        });

        await FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: fullPhone, timeout: 60 });
      } catch (err) {
        cleanup();
        if (cancelledRef.current) return;
        setOtpSending(false);
        setLoading(false);
        toast.error(err.code || err.message || 'OTP failed');
      }
      return;
    }

    // Web: invisible reCAPTCHA
    try {
      try { window.recaptchaVerifier?.clear?.(); } catch { /* verifier already cleared */ }
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', { size: 'invisible' });
      const result = await signInWithPhoneNumber(auth, fullPhone, window.recaptchaVerifier);
      if (cancelledRef.current) return;
      setConfirmResult(result);
      setOtpSending(false);
      setStep(STEPS.OTP);
      startResendTimer();
      setTimeout(() => otpRefs.current[0]?.focus(), 200);
    } catch (err) {
      try { window.recaptchaVerifier?.clear?.(); } catch { /* verifier already cleared */ }
      window.recaptchaVerifier = null;
      if (cancelledRef.current) return;
      setOtpSending(false);
      const msg =
        err.code === 'auth/invalid-phone-number' ? 'Invalid phone number.' :
        err.code === 'auth/too-many-requests'     ? 'Too many attempts — try later.' :
        `OTP error: ${err.code || err.message}`;
      toast.error(msg);
    } finally { if (!cancelledRef.current) setLoading(false); }
  };

  const verifyNative = async (vid, code) => {
    setLoading(true);
    try {
      const credential = PhoneAuthProvider.credential(vid || verificationId, code);
      const result     = await signInWithCredential(auth, credential);
      const token      = await result.user.getIdToken();
      await finishLogin(token);
    } catch (err) {
      const msg =
        err.code === 'auth/invalid-verification-code' ? 'Wrong OTP — check and retry.' :
        err.code === 'auth/code-expired'               ? 'OTP expired — tap Resend.' :
        `Verify error: ${err.code || err.message}`;
      toast.error(msg);
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } finally { setLoading(false); }
  };

  const verifyWeb = async (code) => {
    setLoading(true);
    try {
      const result = await confirmResult.confirm(code);
      const token  = await result.user.getIdToken();
      await finishLogin(token);
    } catch (err) {
      const msg =
        err.code === 'auth/invalid-verification-code' ? 'Wrong OTP — check and retry.' :
        err.code === 'auth/code-expired'               ? 'OTP expired — tap Resend.' :
        `Verify error: ${err.code || err.message}`;
      toast.error(msg);
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } finally { setLoading(false); }
  };

  const verifyOtp = () => {
    const code = otp.join('');
    if (code.length !== 6) return;
    isNativeApp ? verifyNative(verificationId, code) : verifyWeb(code);
  };

  const submitCode = (code) => {
    otpRefs.current.forEach(el => el?.blur());
    setTimeout(() => (isNativeApp ? verifyNative(verificationId, code) : verifyWeb(code)), 120);
  };

  // Handles typing one digit, and a whole code arriving at once (keyboard "from messages"
  // suggestion, SMS autofill or paste), which lands in a single box and is spread across all six.
  const handleOtpChange = (val, idx) => {
    let digits = val.replace(/\D/g, '');
    const next = [...otp];
    if (!digits) { next[idx] = ''; setOtp(next); return; }
    if (digits.length === 2 && otp[idx]) digits = digits.slice(-1); // typed over a filled box
    const start = digits.length >= 6 ? 0 : idx;
    [...digits].slice(0, 6 - start).forEach((d, k) => { next[start + k] = d; });
    setOtp(next);
    if (next.every(d => d !== '')) { submitCode(next.join('')); return; }
    otpRefs.current[Math.min(start + digits.length, 5)]?.focus();
  };
  const handleOtpKey = (e, idx) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  const resendOtp = async () => {
    if (resendTimer > 0) return;
    setOtp(['', '', '', '', '', '']);
    await sendOtp();
  };

  const submitName = async () => {
    if (!name.trim() || name.trim().length < 2) { toast.error('Enter your full name'); return; }
    setLoading(true);
    const res = await login(idToken, name.trim());
    setLoading(false);
    if (res.success) redirectAfterLogin(res);
    else toast.error(res.message || 'Try again.');
  };

  // Android back on the number/code/name screens steps back instead of exiting
  useEffect(() => {
    if (step === STEPS.HOME) return undefined;
    return pushBackHandler(() => handleBack());
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // The sign-in screens are dark: match the Android status bar to it, then restore the app's white bar
  useEffect(() => {
    if (!isNativeApp) return undefined;
    let sb;
    import('@capacitor/status-bar').then((m) => {
      sb = m;
      m.StatusBar.setStyle({ style: m.Style.Dark }).catch(() => {});
      m.StatusBar.setBackgroundColor({ color: '#0B1220' }).catch(() => {});
    }).catch(() => {});
    return () => {
      if (!sb) return;
      sb.StatusBar.setStyle({ style: sb.Style.Light }).catch(() => {});
      sb.StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
    };
  }, []);

  const safeTop = { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' };

  // ── Welcome screen ──────────────────────────────────────────────────────────
  if (step === STEPS.HOME) {
    return (
      <div className="relative min-h-[100dvh] flex flex-col overflow-hidden bg-[#0B1220] font-inter text-white" style={safeTop}>
        <div className="relative flex justify-end px-4">
          <button onClick={() => navigate('/app', { replace: true })}
            className="h-10 px-3 rounded-lg text-[14px] font-semibold text-slate-300 active:bg-white/10 hover:text-white">
            Not now
          </button>
        </div>

        {/* live map: fills the space above the text on phones, the left half on desktop */}
        <div className="pointer-events-none relative flex-1 min-h-[180px] -mt-6 flex justify-center lg:absolute lg:inset-y-0 lg:left-0 lg:w-1/2 lg:mt-0 lg:items-center">
          <LoginMap className="absolute inset-0 w-full h-full lg:static lg:h-auto lg:max-h-[92vh]" />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#0B1220] lg:hidden" />
        </div>

        <div className="relative flex flex-col lg:flex-1 lg:justify-center lg:ml-[50%] lg:max-w-[520px] lg:px-10">
          <div className="px-6 pb-5 -mt-2 lg:mt-0 lg:px-0 lg:pb-8">
            <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white/[0.07] border border-white/10 text-[12px] font-semibold text-slate-300">
              <span className="relative flex w-2 h-2">
                <span className="absolute inset-0 rounded-full bg-kb-300 animate-ping opacity-75" />
                <span className="relative w-2 h-2 rounded-full bg-kb-500" />
              </span>
              Parcels moving city to city
            </span>
            <h1 className="mt-4 text-[32px] lg:text-[44px] leading-[1.1] font-semibold tracking-[-0.03em]">
              Your journey can <span className="bg-gradient-to-r from-kb-500 to-kb-300 bg-clip-text text-transparent">deliver more.</span>
            </h1>
            <p className="mt-3 text-[15.5px] lg:text-[17px] text-slate-400 leading-relaxed">
              Send parcels with travellers already heading your way, or earn on trips you're already taking.
            </p>
          </div>

          <div className="mx-3 lg:mx-0 rounded-[28px] bg-white/[0.06] border border-white/10 backdrop-blur-xl p-4 space-y-3 shadow-[0_-10px_60px_-20px_rgba(255,107,10,0.35)]"
            style={{ marginBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {[
                [BadgeCheck, 'ID-verified travellers'],
                [MessageCircle, 'Chat before you meet'],
                [Star, 'Real reviews'],
              ].map(([icon, text]) => (
                <span key={text} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/[0.06] text-[12px] text-slate-300">
                  {createElement(icon, { size: 13, className: 'text-kb-300' })}{text}
                </span>
              ))}
            </div>
            <button onClick={() => { setStep(STEPS.PHONE); setPhone(''); }}
              className="w-full h-[54px] rounded-2xl bg-kb-500 hover:bg-kb-600 active:scale-[0.99] text-white text-[16px] font-semibold flex items-center justify-center gap-2.5 shadow-[0_8px_30px_-8px_rgba(255,107,10,0.7)] transition">
              <Phone size={18} /> Continue with phone
            </button>
            <button onClick={signInWithGoogle} disabled={googleLoading}
              className="w-full h-[54px] rounded-2xl bg-white hover:bg-slate-100 active:scale-[0.99] text-slate-900 text-[16px] font-semibold flex items-center justify-center gap-3 disabled:opacity-70 transition">
              {googleLoading ? <Spinner dark /> : <><GoogleIcon /><span>Continue with Google</span></>}
            </button>
            <p className="text-center text-[12px] text-slate-400 pt-0.5 leading-relaxed">
              By continuing you agree to our{' '}
              <button onClick={() => setLegalModal('terms')} className="underline underline-offset-2 text-slate-200">Terms</button>
              {' '}and{' '}
              <button onClick={() => setLegalModal('privacy')} className="underline underline-offset-2 text-slate-200">Privacy Policy</button>
            </p>
          </div>
        </div>
        {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
        {/* Kabu only on the welcome step; the number/code screens keep the top-left for Back */}
        <Suspense fallback={null}><AssistantBubble context="login" top={window.innerWidth < 1024} lifted /></Suspense>
      </div>
    );
  }

  // ── Number / code / name screens ────────────────────────────────────────────
  const stepNumber = step === STEPS.PHONE ? 1 : step === STEPS.OTP ? 2 : 3;
  const title = step === STEPS.PHONE ? 'Enter your mobile number'
    : step === STEPS.OTP ? 'Enter the 6-digit code' : 'What should we call you?';
  const StepIcon = step === STEPS.PHONE ? Phone : step === STEPS.OTP ? KeyRound : UserRound;
  const filled = otp.filter(Boolean).length;
  const btn = 'w-full h-[54px] rounded-2xl bg-kb-500 hover:bg-kb-600 active:scale-[0.99] disabled:bg-white/10 disabled:text-slate-500 disabled:shadow-none text-white text-[16px] font-semibold flex items-center justify-center gap-2.5 shadow-[0_8px_30px_-8px_rgba(255,107,10,0.7)] transition';
  const field = 'rounded-2xl bg-white/[0.05] border border-white/10 focus-within:border-kb-500 focus-within:bg-white/[0.08] focus-within:shadow-[0_0_0_4px_rgba(255,107,10,0.18)] transition';

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-[#0B1220] font-inter text-white overflow-y-auto overflow-x-hidden" style={safeTop}>
      <style>{STEP_CSS}</style>
      <LoginMap labels={false} className="pointer-events-none absolute -right-28 -top-16 w-[400px] lg:w-[620px] lg:-right-10 opacity-20" />

      <div className="relative flex items-center gap-3 px-4 w-full max-w-md mx-auto">
        <button onClick={handleBack} aria-label="Back"
          className="w-10 h-10 rounded-full bg-white/[0.07] border border-white/10 flex items-center justify-center text-slate-200 active:bg-white/15 hover:bg-white/10">
          <ArrowLeft size={20} />
        </button>
        {step !== STEPS.NAME && (
          <div className="flex-1 flex items-center gap-2 max-w-[150px] ml-auto" aria-label={`Step ${stepNumber} of 2`}>
            {[1, 2].map(n => (
              <span key={n} className="relative flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <span className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-kb-500 to-kb-300 transition-all duration-500 ${n <= stepNumber ? 'w-full' : 'w-0'}`} />
              </span>
            ))}
          </div>
        )}
      </div>

      <div key={step} className="lm-step relative flex-1 px-6 pt-8 pb-8 w-full max-w-md mx-auto">
        <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-kb-500 to-[#FF9A52] flex items-center justify-center shadow-[0_10px_40px_-10px_rgba(255,107,10,0.8)]">
          <StepIcon size={24} />
        </span>
        <h2 className="mt-6 text-[28px] leading-tight font-semibold tracking-[-0.025em]">{title}</h2>
        <p className="mt-2 text-[15px] text-slate-400 leading-relaxed">
          {step === STEPS.PHONE && "We'll text you a code to confirm it's you."}
          {step === STEPS.OTP && (
            <>Sent to <span className="font-semibold text-white">+91 {phone}</span>{' '}
              <button onClick={handleBack} className="inline-flex items-center gap-1 text-kb-300 font-semibold hover:text-kb-200">
                <Edit2 size={13} /> Change
              </button>
            </>
          )}
          {step === STEPS.NAME && 'This is shown to travellers and senders you connect with.'}
        </p>

        <div id="recaptcha-container" />

        {/* ── Phone ── */}
        {step === STEPS.PHONE && (
          <div className="mt-8 space-y-4">
            <div className={`flex items-stretch h-[58px] overflow-hidden ${field}`}>
              <span className="flex items-center gap-2 pl-4 pr-3 text-[17px] font-semibold text-slate-300 border-r border-white/10">
                <IndiaFlag /> +91
              </span>
              <input
                className="flex-1 min-w-0 px-4 bg-transparent text-[20px] font-semibold tracking-[0.12em] text-white outline-none placeholder:text-slate-600 placeholder:font-normal placeholder:tracking-normal"
                placeholder="98765 43210"
                aria-label="Mobile number"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                onKeyDown={e => e.key === 'Enter' && phone.length === 10 && sendOtp()}
                onFocus={e => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus maxLength={10}
              />
              {phone.length === 10 && <span className="lm-pop flex items-center pr-4 text-emerald-400"><Check size={20} /></span>}
            </div>
            <button onClick={sendOtp} disabled={loading || phone.length < 10} className={btn}>
              {otpSending ? <><Spinner /><span>Sending code</span><SendingDots /></>
                : loading ? <Spinner /> : <><span>Send code</span><ArrowRight size={18} /></>}
            </button>
            {otpSending && (
              <button onClick={handleBack} className="w-full h-11 text-[14px] text-slate-400 font-semibold hover:text-white">
                Wrong number? Go back
              </button>
            )}
            <p className="flex items-center justify-center gap-1.5 pt-2 text-[12.5px] text-slate-500">
              <Shield size={13} /> Your number is only shared after you agree a deal
            </p>
          </div>
        )}

        {/* ── Code ── */}
        {step === STEPS.OTP && (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5 w-full">
              {otp.map((d, i) => (
                <input key={i}
                  ref={el => (otpRefs.current[i] = el)}
                  aria-label={`Digit ${i + 1}`}
                  className={`w-full h-[60px] text-center text-[24px] font-semibold rounded-2xl border outline-none bg-white/[0.05] text-white caret-kb-300 transition
                    ${loading ? 'lm-shimmer border-kb-500/50' : ''}
                    ${d && !loading ? 'lm-pop border-kb-500 bg-kb-500/15 shadow-[0_0_24px_-6px_rgba(255,107,10,0.8)]' : ''}
                    ${!d && !loading ? 'border-white/10 focus:border-kb-300 focus:bg-white/[0.09] focus:shadow-[0_0_0_4px_rgba(255,107,10,0.18)]' : ''}`}
                  style={loading ? { animationDelay: `${i * 0.08}s` } : undefined}
                  value={d}
                  onChange={e => handleOtpChange(e.target.value, i)}
                  onKeyDown={e => handleOtpKey(e, i)}
                  onFocus={e => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  inputMode="numeric" maxLength={6}
                  name="otp" pattern="[0-9]*"
                  autoComplete="one-time-code"
                  autoFocus={i === 0}
                  disabled={loading}
                />
              ))}
            </div>
            <p className="text-[13px] text-slate-500 -mt-2">
              {loading ? <span className="text-kb-300 font-semibold">Checking your code…</span>
                : filled ? `${6 - filled} more to go` : 'The code may fill in automatically from the SMS.'}
            </p>

            {!loading && (
              <>
                <button onClick={verifyOtp} disabled={otp.join('').length !== 6} className={btn}>
                  <Shield size={18} /> Verify and continue
                </button>
                <div className="flex justify-center">
                  {resendTimer > 0 ? (
                    <p className="inline-flex items-center gap-2.5 text-[14px] text-slate-400">
                      <CountdownRing value={resendTimer} total={RESEND_SECS} />
                      Resend code in <span className="font-semibold text-white tabular-nums">{resendTimer}s</span>
                    </p>
                  ) : (
                    <button onClick={resendOtp} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white/[0.06] border border-white/10 text-[14px] font-semibold text-kb-300 hover:bg-white/10">
                      <RotateCcw size={14} /> Resend code
                    </button>
                  )}
                </div>
              </>
            )}
            {loading && <div className="flex justify-center py-2"><Spinner /></div>}
          </div>
        )}

        {/* ── Name ── */}
        {step === STEPS.NAME && (
          <div className="mt-8 space-y-4">
            <div className={`h-[58px] flex ${field}`}>
              <input
                className="w-full px-4 bg-transparent text-[18px] font-semibold text-white outline-none placeholder:text-slate-600 placeholder:font-normal"
                placeholder="Your full name"
                aria-label="Full name"
                autoComplete="name"
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submitName()}
                autoFocus
              />
            </div>
            <button onClick={submitName} disabled={loading || name.trim().length < 2} className={btn}>
              {loading ? <Spinner /> : <><span>Get started</span><ArrowRight size={18} /></>}
            </button>
          </div>
        )}
      </div>

      {verified && <VerifiedOverlay />}
      {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const STEP_CSS = `
.lm-step { animation: lm-in .35s cubic-bezier(.2,.8,.2,1) both; }
.lm-pop { animation: lm-pop .22s ease-out; }
.lm-shimmer { animation: lm-shimmer 1s ease-in-out infinite; }
.lm-check path { stroke-dasharray: 30; stroke-dashoffset: 30; animation: lm-tick .45s .15s ease-out forwards; }
.lm-ring { animation: lm-ring .7s ease-out forwards; }
@keyframes lm-in { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
@keyframes lm-pop { 0% { transform: scale(.85) } 60% { transform: scale(1.08) } 100% { transform: scale(1) } }
@keyframes lm-shimmer { 0%, 100% { background-color: rgba(255,107,10,.06) } 50% { background-color: rgba(255,107,10,.22) } }
@keyframes lm-tick { to { stroke-dashoffset: 0 } }
@keyframes lm-ring { from { transform: scale(.6); opacity: .9 } to { transform: scale(1.9); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .lm-step, .lm-pop, .lm-shimmer, .lm-ring { animation: none } .lm-check path { animation: none; stroke-dashoffset: 0 } }`;

function CountdownRing({ value, total }) {
  const c = 2 * Math.PI * 9;
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" className="-rotate-90" aria-hidden="true">
      <circle cx="11" cy="11" r="9" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="2.5" />
      <circle cx="11" cy="11" r="9" fill="none" stroke="#FF6B0A" strokeWidth="2.5" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - value / total)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
    </svg>
  );
}

function VerifiedOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B1220]/90 backdrop-blur-sm lm-step" role="status">
      <div className="relative w-24 h-24">
        <span className="lm-ring absolute inset-0 rounded-full bg-emerald-400/40" />
        <span className="relative w-24 h-24 rounded-full bg-emerald-500 flex items-center justify-center shadow-[0_0_60px_-10px_rgba(16,185,129,0.9)]">
          <svg width="44" height="44" viewBox="0 0 24 24" className="lm-check" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <p className="mt-6 text-[20px] font-semibold text-white">You're in</p>
      <p className="mt-1 text-[14px] text-slate-400">Welcome to Kabutar</p>
    </div>
  );
}

function IndiaFlag() {
  return (
    <svg width="22" height="15" viewBox="0 0 22 15" className="rounded-[3px] overflow-hidden" aria-hidden="true">
      <rect width="22" height="5" fill="#FF9933" /><rect y="5" width="22" height="5" fill="#fff" /><rect y="10" width="22" height="5" fill="#138808" />
      <circle cx="11" cy="7.5" r="1.8" fill="none" stroke="#000080" strokeWidth=".6" />
    </svg>
  );
}

function SendingDots() {
  return (
    <span className="flex gap-0.5 items-end pb-0.5 ml-0.5">
      {[0, 1, 2].map(i => (
        <span key={i} className="w-1 h-1 rounded-full bg-white inline-block"
          style={{ animation: `bounce 0.9s ease-in-out ${i * 0.2}s infinite` }} />
      ))}
    </span>
  );
}

function Spinner({ dark = false }) {
  return (
    <svg className="animate-spin h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke={dark ? '#374151' : 'white'} strokeWidth="4" />
      <path className="opacity-75" fill={dark ? '#374151' : 'white'} d="M4 12a8 8 0 018-8v8z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 18 18">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
      <path fill="#FBBC05" d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.347 6.175 0 7.55 0 9s.348 2.825.957 4.039l3.007-2.332z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.166 6.656 3.58 9 3.58z"/>
    </svg>
  );
}
