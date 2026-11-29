import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const COLORS = {
  body: '#A9B4C0', wing: '#7D8998', wingTip: '#5F6B7A', head: '#8E9BAA', neck: '#4F8F86',
  beak: '#F4A261', foot: '#E58B8B', eye: '#111827', parcel: '#FF6B0A', ribbon: '#FFE8D5', cloud: '#FFFFFF',
};
const mat = (color, extra = {}) => <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} {...extra} />;

// A stylised pigeon built from simple shapes, wings flapping, carrying a parcel on a string
function Pigeon() {
  const root = useRef(), wingL = useRef(), wingR = useRef(), parcel = useRef(), tail = useRef();
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const { x, y } = state.pointer;
    const scroll = Math.min(window.scrollY / 900, 1);
    if (!root.current) return;
    // Gentle hover, plus a lean towards the pointer and a drift as the page scrolls
    root.current.position.y = Math.sin(t * 1.6) * 0.12 + y * 0.15 - scroll * 0.4;
    root.current.position.x = THREE.MathUtils.lerp(root.current.position.x, x * 0.35 - scroll * 0.8, 0.06);
    root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, -0.7 + x * 0.3, 0.06);
    root.current.rotation.z = THREE.MathUtils.lerp(root.current.rotation.z, y * 0.1 + Math.sin(t * 1.6) * 0.03, 0.06);
    const flap = Math.sin(t * 7) * 0.55;
    wingL.current.rotation.x = -0.25 - flap;
    wingR.current.rotation.x = 0.25 + flap;
    parcel.current.rotation.z = Math.sin(t * 1.6 + 1) * 0.1;
    parcel.current.rotation.x = Math.cos(t * 1.3) * 0.05;
    tail.current.rotation.z = -0.15 + Math.sin(t * 3) * 0.05;
  });

  const wing = (ref, side) => (
    <group ref={ref} position={[0.15, 0.32, 0.4 * side]}>
      <mesh position={[-0.35, 0.02, 0.45 * side]} rotation={[0, side * 0.35, 0]} scale={[0.8, 0.08, 0.5]}><sphereGeometry args={[1, 24, 16]} />{mat(COLORS.wing)}</mesh>
      <mesh position={[-0.95, 0.02, 0.85 * side]} rotation={[0, side * 0.5, 0]} scale={[0.6, 0.06, 0.32]}><sphereGeometry args={[1, 20, 14]} />{mat(COLORS.wingTip)}</mesh>
    </group>
  );

  return (
    <group ref={root} scale={0.9}>
      {/* body */}
      <mesh scale={[1.05, 0.72, 0.66]}><sphereGeometry args={[1, 32, 24]} />{mat(COLORS.body)}</mesh>
      {/* chest */}
      <mesh position={[0.5, -0.05, 0]} scale={[0.6, 0.6, 0.55]}><sphereGeometry args={[1, 24, 18]} />{mat('#BCC5CF')}</mesh>
      {/* neck sheen */}
      <mesh position={[0.72, 0.28, 0]} scale={[0.34, 0.34, 0.36]}><sphereGeometry args={[1, 24, 18]} />{mat(COLORS.neck, { roughness: 0.35, metalness: 0.2 })}</mesh>
      {/* head */}
      <mesh position={[0.92, 0.5, 0]}><sphereGeometry args={[0.31, 28, 20]} />{mat(COLORS.head)}</mesh>
      {/* beak */}
      <mesh position={[1.22, 0.47, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.075, 0.26, 16]} />{mat(COLORS.beak)}</mesh>
      {/* eyes */}
      {[0.17, -0.17].map(z => (
        <mesh key={z} position={[1.06, 0.58, z]}><sphereGeometry args={[0.05, 12, 12]} />{mat(COLORS.eye, { roughness: 0.2 })}</mesh>
      ))}
      {/* tail */}
      <group ref={tail} position={[-1.0, 0.0, 0]}>
        <mesh position={[-0.3, -0.05, 0]} rotation={[0, 0, 0.1]} scale={[0.7, 0.07, 0.42]}><sphereGeometry args={[1, 20, 14]} />{mat(COLORS.wingTip)}</mesh>
      </group>
      {wing(wingL, 1)}
      {wing(wingR, -1)}
      {/* tucked feet */}
      {[0.14, -0.14].map(z => (
        <mesh key={z} position={[0.1, -0.68, z]} rotation={[0, 0, 0.3]}><cylinderGeometry args={[0.03, 0.025, 0.22, 8]} />{mat(COLORS.foot)}</mesh>
      ))}
      {/* parcel on a string */}
      <group ref={parcel} position={[0.15, -0.7, 0]}>
        {[0.14, -0.14].map(z => (
          <mesh key={z} position={[0, -0.28, z]}><cylinderGeometry args={[0.008, 0.008, 0.56, 6]} />{mat('#B7916B')}</mesh>
        ))}
        <group position={[0, -0.78, 0]}>
          <mesh><boxGeometry args={[0.62, 0.44, 0.5]} />{mat(COLORS.parcel, { roughness: 0.45 })}</mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.46, 0.52]} />{mat(COLORS.ribbon)}</mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.64, 0.1, 0.52]} />{mat(COLORS.ribbon)}</mesh>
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
        <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 20, 16]} />{mat(COLORS.cloud, { roughness: 1, transparent: true, opacity: 0.92 })}</mesh>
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
      <ambientLight intensity={1.05} />
      <hemisphereLight args={['#FFF3E6', '#F3DCC8', 0.8]} />
      <directionalLight position={[3, 5, 4]} intensity={2.1} />
      <directionalLight position={[-4, 2, -2]} intensity={0.7} color="#FFD8B5" />
      <Pigeon />
      <Cloud position={[-2.0, 1.5, -1.5]} scale={0.8} speed={0.18} />
      <Cloud position={[2.0, 1.7, -2]} scale={0.65} speed={0.14} offset={2} />
      <Cloud position={[1.9, -1.2, -1]} scale={0.55} speed={0.2} offset={4} />
      {/* soft shadow on the "ground" below the bird */}
      <mesh position={[0, -2.0, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.8, 0.8, 1]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#C2763A" transparent opacity={0.1} />
      </mesh>
    </Canvas>
  );
}
