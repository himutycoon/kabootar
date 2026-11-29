import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './hooks';

// Fades and lifts its content into place the first time it scrolls into view
export default function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(() => typeof window === 'undefined' || prefersReducedMotion() || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (shown) return undefined;
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <div ref={ref} className={className}
      style={{
        opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(26px)',
        transition: `opacity 700ms ease ${delay}ms, transform 800ms cubic-bezier(.2,.8,.2,1) ${delay}ms`,
      }}>
      {children}
    </div>
  );
}
