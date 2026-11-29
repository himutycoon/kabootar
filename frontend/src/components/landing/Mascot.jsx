import { motion as Motion, useReducedMotion } from 'framer-motion';
import TiltSurface from './TiltSurface';

// Kabutar's pigeon mascot: a cut-out illustration that floats gently and leans toward the pointer.
export default function Mascot({ className = '', float = true, tilt = true, priority = false, sizes = '(min-width: 1024px) 560px, 92vw' }) {
  const reduce = useReducedMotion();
  return (
    <TiltSurface max={5} enabled={tilt} className={`[perspective:1000px] ${className}`}>
      <Motion.div
        animate={float && !reduce ? { y: [0, -14, 0], rotate: [0, 0.8, 0] } : undefined}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
        <img
          src="/landing/mascot-1100.webp"
          srcSet="/landing/mascot-640.webp 640w, /landing/mascot-1100.webp 1100w"
          sizes={sizes} width="1100" height="726"
          alt="Kabutar's pigeon mascot in an orange K cap and backpack, flying with a parcel"
          loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" draggable="false"
          className="w-full h-auto select-none drop-shadow-[0_28px_28px_rgba(194,118,58,0.28)]"
          style={{ transform: 'rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))', transition: 'transform .2s ease-out' }} />
      </Motion.div>
    </TiltSurface>
  );
}
