import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Palette taken from the Kabutar icon: a white pigeon carrying an orange parcel
const C = {
  body: '#F8F6F2', chest: '#FFFFFF', wing: '#F1F3F6', feather: '#DDE3EB', featherDark: '#C9D2DD', neck: '#EAEFF5',
  beak: '#FF9E4A', cere: '#F6EDE3', foot: '#F29A9A', eye: '#1B2433', parcel: '#FF6B0A', parcelDark: '#E85D00', ribbon: '#FFE8D5',
  string: '#C9A27C', cloud: '#FFFFFF',
};
const M = (color, extra = {}) => <meshStandardMaterial color={color} roughness={0.62} metalness={0.02} {...extra} />;
const S = ({ pos, scale, rot, color, args = [1, 28, 20], extra }) => (
  <mesh position={pos} scale={scale} rotation={rot}><sphereGeometry args={args} />{M(color, extra)}</mesh>
);

// A wing made of three overlapping feather blades, flapping about its root
function Wing({ innerRef, side }) {
  return (
    <group ref={innerRef} position={[0.18, 0.34, 0.36 * side]}>
      <S pos={[-0.3, 0.02, 0.42 * side]} rot={[0, side * 0.3, 0]} scale={[0.85, 0.1, 0.52]} color={C.wing} />
      <S pos={[-0.62, 0.0, 0.7 * side]} rot={[0, side * 0.42, 0]} scale={[0.72, 0.085, 0.4]} color={C.feather} />
      <S pos={[-0.98, -0.02, 0.98 * side]} rot={[0, side * 0.55, 0]} scale={[0.6, 0.07, 0.3]} color={C.featherDark} />
    </group>
  );
}

function Pigeon() {
  const root = useRef(), wingL = useRef(), wingR = useRef(), parcel = useRef(), tail = useRef(), head = useRef();
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const { x, y } = state.pointer;
    const scroll = Math.min(window.scrollY / 900, 1);
    if (!root.current) return;
    root.current.position.y = Math.sin(t * 1.6) * 0.13 + y * 0.15 - scroll * 0.4;
    root.current.position.x = THREE.MathUtils.lerp(root.current.position.x, x * 0.35 - scroll * 0.8, 0.06);
    root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, -0.62 + x * 0.3, 0.06);
    root.current.rotation.z = THREE.MathUtils.lerp(root.current.rotation.z, y * 0.1 + Math.sin(t * 1.6) * 0.035, 0.06);
    const flap = Math.sin(t * 5.5) * 0.5;
    // wings held high and beating, so they read as wings from the three-quarter view
    wingL.current.rotation.x = -0.95 - flap;
    wingR.current.rotation.x = 0.95 + flap;
    parcel.current.rotation.z = Math.sin(t * 1.6 + 1) * 0.1;
    parcel.current.rotation.x = Math.cos(t * 1.3) * 0.05;
    tail.current.rotation.z = -0.12 + Math.sin(t * 3) * 0.05;
    head.current.rotation.z = Math.sin(t * 1.2) * 0.05; // a small, friendly nod
  });

  return (
    <group ref={root} scale={0.92}>
      {/* body and chest */}
      <S scale={[1.08, 0.74, 0.68]} color={C.body} />
      <S pos={[0.52, -0.06, 0]} scale={[0.62, 0.62, 0.58]} color={C.chest} />
      {/* neck feathers */}
      <S pos={[0.74, 0.3, 0]} scale={[0.36, 0.34, 0.38]} color={C.neck} />
      {/* head */}
      <group ref={head} position={[0.95, 0.52, 0]}>
        <S scale={[0.33, 0.32, 0.31]} color={C.body} />
        <S pos={[0.2, -0.05, 0]} scale={[0.17, 0.13, 0.2]} color={C.cere} args={[1, 16, 12]} />
        <mesh position={[0.34, -0.02, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.075, 0.27, 18]} />{M(C.beak)}</mesh>
        {[0.18, -0.18].map(z => (
          <group key={z} position={[0.12, 0.08, z]}>
            <S scale={[0.062, 0.062, 0.062]} color={C.eye} extra={{ roughness: 0.2 }} args={[1, 14, 12]} />
            <S pos={[0.025, 0.025, z > 0 ? 0.03 : -0.03]} scale={[0.02, 0.02, 0.02]} color="#FFFFFF" args={[1, 8, 8]} extra={{ roughness: 0.1 }} />
          </group>
        ))}
        {/* soft crest */}
        <S pos={[-0.08, 0.27, 0]} scale={[0.1, 0.07, 0.08]} color={C.neck} args={[1, 12, 10]} />
      </group>
      {/* tail: a small fan of three feathers */}
      <group ref={tail} position={[-1.02, 0.02, 0]}>
        {[-0.3, 0, 0.3].map((a, i) => (
          <S key={i} pos={[-0.34, -0.04, a * 0.5]} rot={[0, a, 0.1]} scale={[0.62, 0.06, 0.2]} color={i === 1 ? C.featherDark : C.feather} args={[1, 18, 12]} />
        ))}
      </group>
      <Wing innerRef={wingL} side={1} />
      <Wing innerRef={wingR} side={-1} />
      {/* tucked feet */}
      {[0.14, -0.14].map(z => (
        <mesh key={z} position={[0.12, -0.7, z]} rotation={[0, 0, 0.3]}><cylinderGeometry args={[0.03, 0.025, 0.22, 8]} />{M(C.foot)}</mesh>
      ))}
      {/* the orange parcel, hanging from a string and swinging */}
      <group ref={parcel} position={[0.16, -0.72, 0]}>
        {[0.14, -0.14].map(z => (
          <mesh key={z} position={[0, -0.28, z]}><cylinderGeometry args={[0.008, 0.008, 0.56, 6]} />{M(C.string)}</mesh>
        ))}
        <group position={[0, -0.8, 0]}>
          <mesh><boxGeometry args={[0.64, 0.46, 0.52]} />{M(C.parcel, { roughness: 0.4 })}</mesh>
          <mesh position={[0, -0.235, 0]}><boxGeometry args={[0.66, 0.02, 0.54]} />{M(C.parcelDark)}</mesh>
          <mesh><boxGeometry args={[0.1, 0.48, 0.54]} />{M(C.ribbon)}</mesh>
          <mesh><boxGeometry args={[0.66, 0.1, 0.54]} />{M(C.ribbon)}</mesh>
          <S pos={[0, 0.27, 0]} scale={[0.09, 0.05, 0.09]} color={C.ribbon} args={[1, 12, 10]} />
        </group>
      </group>
    </group>
  );
}

// A soft cloud from a few overlapping spheres, drifting slowly
function Cloud({ position, scale = 1, speed = 0.15, offset = 0 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime * speed + offset;
    ref.current.position.x = position[0] + Math.sin(t) * 0.5;
    ref.current.position.y = position[1] + Math.cos(t * 0.7) * 0.08;
  });
  return (
    <group ref={ref} position={position} scale={scale}>
      {[[0, 0, 0, 0.5], [0.45, -0.05, 0.1, 0.38], [-0.45, -0.08, 0, 0.36], [0.1, 0.22, 0, 0.34]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 20, 16]} />{M(C.cloud, { roughness: 1, transparent: true, opacity: 0.94 })}</mesh>
      ))}
    </group>
  );
}

// Tiny drifting orange sparks: quiet depth behind the bird
function Sparks() {
  const g = useRef();
  const pts = [[-2.6, -0.6, -2], [2.7, 0.2, -2.4], [-1.4, 1.9, -3], [1.6, -1.6, -2.2], [2.4, 1.5, -3], [-2.9, 0.9, -2.6]];
  useFrame((state) => {
    if (!g.current) return;
    g.current.children.forEach((m, i) => { m.position.y = pts[i][1] + Math.sin(state.clock.elapsedTime * 0.6 + i) * 0.15; });
  });
  return (
    <group ref={g}>
      {pts.map((p, i) => (
        <mesh key={i} position={p}><sphereGeometry args={[0.06 + (i % 3) * 0.02, 10, 10]} /><meshBasicMaterial color="#FFB07A" transparent opacity={0.55} /></mesh>
      ))}
    </group>
  );
}

export default function Hero3D({ active, onReady, eventSource }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.3, 7.6], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      eventSource={eventSource?.current || undefined}
      eventPrefix="client"
      onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); onReady?.(); }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden="true">
      <ambientLight intensity={0.95} />
      <hemisphereLight args={['#FFF6EC', '#F0D8C0', 0.85]} />
      <directionalLight position={[3, 5, 4]} intensity={2.0} />
      <directionalLight position={[-4, 2.5, -2]} intensity={0.9} color="#FFD3A8" />
      <directionalLight position={[0, -3, 3]} intensity={0.35} color="#FFE2C6" />
      <Pigeon />
      <Cloud position={[-2.0, 1.5, -1.5]} scale={0.8} speed={0.18} />
      <Cloud position={[2.0, 1.7, -2]} scale={0.65} speed={0.14} offset={2} />
      <Cloud position={[1.9, -1.2, -1]} scale={0.55} speed={0.2} offset={4} />
      <Sparks />
      {/* soft shadow on the "ground" below the bird */}
      <mesh position={[0, -2.0, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.8, 0.8, 1]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#C2763A" transparent opacity={0.1} />
      </mesh>
    </Canvas>
  );
}
