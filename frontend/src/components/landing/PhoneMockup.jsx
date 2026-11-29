import TiltSurface from './TiltSurface';

// A phone frame around a REAL screenshot of the Kabutar app (see /public/landing).
export default function PhoneMockup({ src, alt = '', tilt = true, className = '', width = 260 }) {
  return (
    <TiltSurface max={9} enabled={tilt} className={`${className} [perspective:1100px]`}>
      <div
        className="mx-auto rounded-[40px] bg-slate-900 p-2.5 transition-transform duration-200 ease-out will-change-transform shadow-[0_40px_70px_-25px_rgba(15,23,42,0.5)]"
        style={{ width, transform: 'rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))', transformStyle: 'preserve-3d' }}>
        <div className="relative rounded-[31px] bg-[#FAF9F7] overflow-hidden" style={{ aspectRatio: '390 / 844' }}>
          <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover object-top" draggable="false" />
          {/* glass reflection that follows the pointer */}
          <div className="pointer-events-none absolute inset-0 rounded-[31px] opacity-50"
            style={{ background: 'radial-gradient(circle at var(--gx,50%) var(--gy,20%), rgba(255,255,255,0.32), transparent 55%)' }} />
        </div>
      </div>
    </TiltSurface>
  );
}
