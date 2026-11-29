import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './hooks';

gsap.registerPlugin(ScrollTrigger);

let lenis = null;

// Smooth, inertial scrolling for the landing page, wired into GSAP so scroll-driven
// animations stay in step. Returns a cleanup function.
export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {};
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  const onScroll = () => ScrollTrigger.update();
  lenis.on('scroll', onScroll);
  const tick = (time) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    lenis?.off?.('scroll', onScroll);
    lenis?.destroy();
    lenis = null;
  };
}

// Scroll to a section, using the smooth scroller when it is running
export function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -64, duration: 1.2 });
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export { gsap, ScrollTrigger };
