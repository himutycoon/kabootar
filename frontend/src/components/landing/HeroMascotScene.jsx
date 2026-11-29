import Mascot from './Mascot';

// The mascot on a stage of soft clouds, a dashed route and two location pins
function Pin({ x, y, scale = 1, glow }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {glow && <circle cy="-8" r="26" fill="#FF6B0A" opacity="0.18" />}
      <ellipse cy="18" rx="9" ry="3.2" fill="#C2763A" opacity="0.25" />
      <path d="M0 -26 C -10 -26 -16 -19 -16 -11 C -16 0 0 14 0 14 C 0 14 16 0 16 -11 C 16 -19 10 -26 0 -26Z" fill="#FF6B0A" />
      <circle cy="-11" r="5.5" fill="#fff" />
    </g>
  );
}

const cloud = 'absolute rounded-full bg-gradient-to-b from-white to-[#F4E8DC] shadow-[0_10px_24px_-12px_rgba(194,118,58,0.35)]';

export default function HeroMascotScene() {
  return (
    <div className="relative w-full aspect-[1/0.95]">
      {/* soft clouds (behind the route) */}
      <span aria-hidden="true" className={`${cloud} left-[-3%] bottom-[2%] w-[46%] h-[15%]`} />
      <span aria-hidden="true" className={`${cloud} left-[8%] bottom-[9%] w-[28%] h-[13%]`} />
      <span aria-hidden="true" className={`${cloud} right-[0%] bottom-[11%] w-[24%] h-[9%] opacity-90`} />
      <span aria-hidden="true" className="absolute left-[22%] right-[12%] bottom-[1%] h-[5%] rounded-full bg-[#C2763A]/15 blur-md" />

      {/* faint skyline, the route and its two pins */}
      <svg aria-hidden="true" viewBox="0 0 560 515" className="absolute inset-0 w-full h-full">
        <path d="M40 446 C 110 470, 150 400, 190 330 S 330 120, 528 66" fill="none" stroke="#FF9A4D" strokeWidth="2.4" strokeDasharray="6 7" strokeLinecap="round" opacity="0.85" />
        <Pin x={40} y={442} scale={1.05} />
        <Pin x={528} y={62} scale={0.95} glow />
      </svg>

      <Mascot priority className="absolute inset-x-[11%] top-[1%]" />
    </div>
  );
}
