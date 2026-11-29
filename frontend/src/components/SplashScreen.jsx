import { useEffect, useState } from 'react';

// Launch screen: Kabutar's pigeon flies in, the wordmark settles, then the app opens.
// First launch is a little longer; after that it is a quick flash.
export default function SplashScreen({ onDone }) {
  // phase: 1 = flying in   2 = landed, wordmark   3 = tagline and progress   4 = exit
  const [phase, setPhase] = useState(1);

  useEffect(() => {
    let seen = false;
    try { seen = !!localStorage.getItem('kabutar_splash_seen'); localStorage.setItem('kabutar_splash_seen', '1'); } catch { /* storage unavailable */ }
    const T = seen ? [250, 450, 800, 1250] : [900, 1500, 2900, 3400];
    const timers = [
      setTimeout(() => setPhase(2), T[0]),
      setTimeout(() => setPhase(3), T[1]),
      setTimeout(() => setPhase(4), T[2]),
      setTimeout(() => onDone(), T[3]),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  const bird = phase === 1 ? 'translate(-240px, 60px) rotate(-10deg)' : phase === 4 ? 'translate(180px, -220px) rotate(14deg)' : 'translate(0, 0) rotate(0deg)';
  const birdMove = phase === 2 ? 'transform 1s cubic-bezier(0.22,1.15,0.36,1)' : phase === 4 ? 'transform 0.5s cubic-bezier(0.55,0,1,0.45)' : 'none';

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        background: 'linear-gradient(180deg, #FFF1E2 0%, #FFFFFF 72%)',
        opacity: phase === 4 ? 0 : 1,
        transform: phase === 4 ? 'scale(1.04)' : 'scale(1)',
        transition: 'opacity 0.5s ease, transform 0.5s ease',
      }}>
      <div aria-hidden="true" className="absolute w-[420px] h-[420px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(255,107,10,0.22), rgba(255,107,10,0) 68%)', top: '18%' }} />

      <div style={{ transform: bird, transition: birdMove, animation: phase === 2 || phase === 3 ? 'kbHover 2s ease-in-out infinite' : 'none' }}>
        <img src="/landing/mascot-640.webp" alt="" width={300} height={198} draggable="false"
          style={{ width: 300, height: 'auto', filter: 'drop-shadow(0 22px 22px rgba(194,118,58,0.28))' }} />
      </div>

      <img src="/brand/wordmark.png" alt="Kabutar" draggable="false"
        style={{
          height: 46, width: 'auto', marginTop: 10,
          opacity: phase >= 2 ? 1 : 0, transform: phase >= 2 ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.92)',
          transition: 'opacity 0.5s ease, transform 0.6s cubic-bezier(0.34,1.4,0.64,1)',
        }} />

      <p style={{
        marginTop: 14, color: '#5A667D', fontSize: 14, fontWeight: 500, fontFamily: 'Inter, sans-serif',
        opacity: phase >= 3 ? 1 : 0, transform: phase >= 3 ? 'translateY(0)' : 'translateY(8px)', transition: 'opacity 0.4s ease, transform 0.4s ease',
      }}>
        Every journey can carry a little more.
      </p>

      <div style={{ position: 'absolute', bottom: 56, left: '50%', transform: 'translateX(-50%)', width: 140, opacity: phase >= 3 ? 1 : 0, transition: 'opacity 0.3s ease' }}>
        <div style={{ height: 3, background: '#F1E4D6', borderRadius: 99, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: '100%', background: '#FF6B0A', borderRadius: 99, transformOrigin: 'left', animation: phase >= 3 ? 'kbFill 1.6s ease-out forwards' : 'none', transform: 'scaleX(0)' }} />
        </div>
      </div>

      <style>{`
        @keyframes kbHover { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        @keyframes kbFill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
      `}</style>
    </div>
  );
}
