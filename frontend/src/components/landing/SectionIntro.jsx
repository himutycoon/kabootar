import Reveal from './Reveal';

export default function SectionIntro({ eyebrow, title, body, center, inverted, light }) {
  const eyebrowCls = inverted ? 'text-kb-300' : light ? 'text-white/80' : 'text-kb-600';
  const titleCls = inverted || light ? 'text-white' : 'text-slate-900';
  const bodyCls = inverted ? 'text-slate-300' : light ? 'text-white/85' : 'text-slate-600';
  return (
    <Reveal className={center ? 'text-center max-w-2xl mx-auto' : 'max-w-xl'}>
      {eyebrow && <p className={`text-[13px] font-semibold tracking-wide uppercase ${eyebrowCls}`}>{eyebrow}</p>}
      <h2 className={`mt-2 text-3xl lg:text-[40px] font-semibold tracking-[-0.025em] leading-[1.15] ${titleCls}`}>{title}</h2>
      {body && <p className={`mt-4 text-base lg:text-lg leading-relaxed ${bodyCls}`}>{body}</p>}
    </Reveal>
  );
}
