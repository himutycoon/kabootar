import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './hooks';

// A perspective container that tells its children where the pointer is, through CSS variables
// (--rx, --ry for the lean, --gx, --gy for a moving light). Nothing re-renders on pointer move.
// Disabled on touch screens, for reduced motion, or when `enabled` is false.
export default function TiltSurface({ max = 10, enabled = true, className = '', children }) {
  const ref = useRef(null);
  const frame = useRef(0);
  const allowed = useRef(false);

  useEffect(() => {
    allowed.current = enabled && !prefersReducedMotion() && !window.matchMedia?.('(pointer: coarse)').matches;
    return () => cancelAnimationFrame(frame.current);
  }, [enabled]);

  const apply = (rx, ry, gx, gy, glow = 1) => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', `${rx}deg`);
    el.style.setProperty('--ry', `${ry}deg`);
    el.style.setProperty('--gx', `${gx}%`);
    el.style.setProperty('--gy', `${gy}%`);
    el.style.setProperty('--glow', `${glow}`);
  };
  const onPointerMove = (e) => {
    if (!allowed.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => apply((0.5 - py) * max * 2, (px - 0.5) * max * 2, px * 100, py * 100));
  };
  const onPointerLeave = () => { cancelAnimationFrame(frame.current); apply(0, 0, 50, 50, 0); };

  return (
    <div ref={ref} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} className={className}>
      {children}
    </div>
  );
}
