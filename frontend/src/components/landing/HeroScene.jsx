import HeroMascotScene from './HeroMascotScene';

// The hero visual: Kabutar's pigeon mascot on a warm glow
export default function HeroScene() {
  return (
    <div className="relative w-full">
      <div aria-hidden="true" className="absolute inset-[4%] rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(255,107,10,0.30),rgba(255,138,61,0.12)_46%,rgba(255,107,10,0)_72%)]" />
      <HeroMascotScene />
    </div>
  );
}
