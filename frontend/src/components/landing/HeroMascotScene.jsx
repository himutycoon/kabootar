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
    <div className="relative w-full aspect-[1/0.92]">
      {/* soft clouds (behind the route) */}
      <span aria-hidden="true" className={`${cloud} left-[-3%] bottom-[2%] w-[46%] h-[15%]`} />
      <span aria-hidden="true" className={`${cloud} left-[8%] bottom-[9%] w-[28%] h-[13%]`} />
      <span aria-hidden="true" className={`${cloud} right-[0%] bottom-[11%] w-[24%] h-[9%] opacity-90`} />
      <span aria-hidden="true" className="absolute left-[22%] right-[12%] bottom-[1%] h-[5%] rounded-full bg-[#C2763A]/15 blur-md" />

      {/* faint skyline, the route and its two pins */}
      <svg aria-hidden="true" viewBox="0 0 560 515" className="absolute inset-0 w-full h-full">
        <g fill="#E6E1EC" opacity="0.75">
          <rect x="52" y="392" width="26" height="74" rx="2" /><rect x="84" y="364" width="30" height="102" rx="2" />
          <rect x="120" y="402" width="24" height="64" rx="2" /><rect x="150" y="380" width="28" height="86" rx="2" />
          <rect x="184" y="410" width="22" height="56" rx="2" />
        </g>
        <path d="M70 418 C 150 300, 250 372, 332 258 S 452 150, 496 84" fill="none" stroke="#FF9A4D" strokeWidth="2.4" strokeDasharray="6 7" strokeLinecap="round" opacity="0.85" />
        <Pin x={70} y={414} scale={1.05} />
        <Pin x={500} y={86} scale={0.95} glow />
      </svg>

      <Mascot priority className="absolute inset-x-[-2%] top-[4%]" />
    </div>
  );
}
