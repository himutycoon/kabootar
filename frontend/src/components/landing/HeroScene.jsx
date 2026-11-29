import { lazy, Suspense, useRef, useState } from 'react';
import { useCapable3D, useInView } from './hooks';

// Heavy 3D code is only downloaded on devices that can run it, after the page is already readable
const Hero3D = lazy(() => import('./Hero3D'));
const SplineHero = lazy(() => import('./SplineHero'));

const SPLINE_URL = import.meta.env.VITE_SPLINE_SCENE; // set this to use a Spline design instead of the built-in pigeon

// The hero visual: a live 3D scene on capable devices, the still illustration for everyone else
// (and while the 3D scene is loading, so there is never an empty box).
export default function HeroScene({ fallback }) {
  const capable = useCapable3D();
  const box = useRef(null);
  const inView = useInView(box);
  const [ready, setReady] = useState(false);

  return (
    <div ref={box} className="relative w-full aspect-[1/0.92]">
      {/* warm glow behind the scene */}
      <div aria-hidden="true" className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(255,107,10,0.38),rgba(255,138,61,0.14)_45%,rgba(255,107,10,0)_70%)]" />
      <div className={`absolute inset-0 transition-opacity duration-700 ${capable && ready ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        {fallback}
      </div>
      {capable && (
        <Suspense fallback={null}>
          {SPLINE_URL
            ? <SplineHero url={SPLINE_URL} onReady={() => setReady(true)} />
            : <Hero3D active={inView} eventSource={box} onReady={() => setReady(true)} />}
        </Suspense>
      )}
    </div>
  );
}
