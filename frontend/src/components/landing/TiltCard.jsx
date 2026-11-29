import TiltSurface from './TiltSurface';

// A card that leans towards the pointer, with a soft light on its surface. On touch screens
// and for people who prefer reduced motion it is just a card.
export default function TiltCard({ children, className = '', max = 8, glare = 'rgba(255,107,10,0.10)' }) {
  return (
    <TiltSurface max={max} className="[perspective:900px] h-full">
      <div
        className={`relative h-full transition-transform duration-200 ease-out will-change-transform ${className}`}
        style={{ transform: 'rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))', transformStyle: 'preserve-3d' }}>
        {children}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{ opacity: 'var(--glow, 0)', background: `radial-gradient(circle at var(--gx,50%) var(--gy,50%), ${glare}, transparent 60%)` }} />
      </div>
    </TiltSurface>
  );
}
