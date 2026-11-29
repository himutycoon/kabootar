import Spline from '@splinetool/react-spline';

// Renders a Spline scene (set VITE_SPLINE_SCENE to its exported ".splinecode" URL).
export default function SplineHero({ url, onReady }) {
  return (
    <div className="absolute inset-0">
      <Spline scene={url} onLoad={onReady} />
    </div>
  );
}
