import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
};

// Real 3D only where it will run smoothly: WebGL present, motion allowed, enough memory and cores,
// and not on a small low-end phone. Everyone else gets the still illustration.
export function useCapable3D() {
  const [capable] = useState(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return false;
    if (prefersReducedMotion() || !hasWebGL()) return false;
    const mem = navigator.deviceMemory;           // undefined on some browsers
    const cores = navigator.hardwareConcurrency || 4;
    const small = window.innerWidth < 768;
    if (cores < 4) return false;
    if (mem !== undefined && mem < 4) return false;
    if (small && (mem === undefined || mem < 6)) return false;
    return true;
  });
  return capable;
}

// True while the element is on screen
export function useInView(ref, options = { rootMargin: '120px' }) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), options);
    io.observe(el);
    return () => io.disconnect();
  }, [ref]); // eslint-disable-line react-hooks/exhaustive-deps
  return inView;
}
