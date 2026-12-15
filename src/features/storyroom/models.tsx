import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Shape, type Group, type Texture } from 'three'
import type { SceneProps } from './story'

type V = [number, number, number]
export function Block({ at, size, color, map }: { at: V; size: V; color: string; map?: Texture }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} map={map} roughness={0.85} />
    </mesh>
  )
}
function Bead({ at, size, color, angle = 0 }: { at: V; size: V; color: string; angle?: number }) {
  return (
    <mesh position={at} scale={size} rotation-z={angle}>
      <sphereGeometry args={[1, 22, 16]} />
      <meshStandardMaterial color={color} roughness={0.78} />
    </mesh>
  )
}
function Shade({ x, z, width }: { x: number; z: number; width: number }) {
  return (
    <mesh position={[x, 0.025, z]} scale={[width, 0.36, 1]} rotation-x={-Math.PI / 2}>
      <circleGeometry args={[1, 32]} />
      <meshBasicMaterial color="#261937" transparent opacity={0.24} depthWrite={false} />
    </mesh>
  )
}
function Rabbit() {
  const cream = '#fff1da'
  return (
    <group rotation-y={0.48}>
      <Bead at={[-0.42, 0.37, -0.26]} size={[0.22, 0.22, 0.22]} color={cream} />
      <Bead at={[0, 0.59, 0]} size={[0.48, 0.62, 0.43]} color={cream} />
      <Bead at={[0, 1.39, 0]} size={[0.68, 0.61, 0.59]} color={cream} />
      {[-1, 1].map((i) => (
        <group key={i}>
          <group position={[i * 0.27, 1.81, 0]} rotation-z={i === 1 ? -0.08 : 0.44}>
            <Bead at={[0, 0.43, 0]} size={[0.185, 0.63, 0.15]} color={cream} />
            <Bead at={[0, 0.47, 0.083]} size={[0.117, 0.47, 0.088]} color="#f6a994" />
          </group>
          <Bead at={[i * 0.285, 0.16, 0.18]} size={[0.23, 0.165, 0.32]} color={cream} />
          <Bead
            at={[i * 0.355, 0.675, 0.31]}
            size={[0.15, 0.277, 0.155]}
            angle={-i * 0.41}
            color={cream}
          />
          <Bead at={[i * 0.285, 1.45, 0.54]} size={[0.063, 0.083, 0.055]} color="#3e2630" />
          <Bead at={[i * 0.285 + 0.015, 1.485, 0.591]} size={[0.018, 0.02, 0.013]} color="white" />
          <Bead at={[i * 0.405, 1.3, 0.461]} size={[0.096, 0.054, 0.039]} color="#ffab93" />
          <Bead at={[i * 0.083, 1.306, 0.56]} size={[0.117, 0.099, 0.067]} color="#fff9e9" />
        </group>
      ))}
      <Bead at={[0, 1.38, 0.613]} size={[0.066, 0.043, 0.044]} color="#ae5340" />
      <Bead at={[-0.55, 0.78, 0.12]} size={[0.45, 0.13, 0.119]} angle={0.42} color="#e83f20" />
      <Bead at={[0, 0.947, 0]} size={[0.526, 0.138, 0.52]} color="#c02b21" />
      <Bead at={[0, 1.044, 0]} size={[0.539, 0.117, 0.518]} color="#fc542a" />
    </group>
  )
}
function Star() {
  const star = useMemo(() => {
    const s = new Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.294 : 0.55
      const x = r * Math.sin(a),
        y = r * Math.cos(a)
      if (!i) s.moveTo(x, y)
      else s.lineTo(x, y)
    }
    s.closePath()
    return s
  }, [])
  return (
    <>
      <mesh>
        <extrudeGeometry
          args={[star, { depth: 0.12, bevelSize: 0.052, bevelThickness: 0.05, bevelSegments: 4 }]}
        />
        <meshStandardMaterial color="#ffcc37" emissive="#d47800" emissiveIntensity={0.65} />
      </mesh>
      {[-1, 1].map((i) => (
        <Bead key={i} at={[i * 0.123, 0.037, 0.179]} size={[0.032, 0.052, 0.02]} color="#4f2c22" />
      ))}
      <pointLight position={[-0.2, 0.1, 0.5]} intensity={3.4} distance={3.1} color="#ffcd69" />
    </>
  )
}
function Pine({ at, scale }: { at: V; scale: number }) {
  return (
    <group position={at} scale={scale}>
      <Block at={[0, 0.3, 0]} size={[0.16, 0.6, 0.15]} color="#8a462b" />
      {[0, 1, 2].map((i) => (
        <mesh key={i} position-y={0.76 + i * 0.45}>
          <coneGeometry args={[0.72 - i * 0.126, 1.17, 9]} />
          <meshStandardMaterial color={['#14605b', '#228475', '#51a588'][i]} flatShading />
        </mesh>
      ))}
    </group>
  )
}
export function Cloud({ at, scale = 1 }: { at: V; scale?: number }) {
  return (
    <group position={at} scale={scale}>
      <Bead at={[0, 0, 0]} size={[0.86, 0.24, 0.37]} color="#ffe6e8" />
      <Bead at={[-0.15, 0.18, 0]} size={[0.39, 0.34, 0.3]} color="#fff8ed" />
      <Bead at={[0.28, 0.12, 0]} size={[0.31, 0.28, 0.36]} color="#fff1ee" />
    </group>
  )
}
function Cabin() {
  return (
    <group position={[2.13, 0, -0.39]} rotation-y={-0.25}>
      <Block at={[0, 0.55, 0]} size={[1.32, 1.1, 1.12]} color="#ffe5b2" />
      <Block at={[-0.26, 0.39, 0.57]} size={[0.36, 0.78, 0.05]} color="#904222" />
      <Block at={[0.29, 0.62, 0.59]} size={[0.4, 0.41, 0.065]} color="#843b23" />
      <mesh position={[0.29, 0.62, 0.63]}>
        <planeGeometry args={[0.32, 0.33]} />
        <meshBasicMaterial color="#ffdf65" />
      </mesh>
      <Block at={[0.29, 0.62, 0.645]} size={[0.028, 0.36, 0.02]} color="#934326" />
      <Block at={[0.52, 1.45, -0.17]} size={[0.21, 0.85, 0.27]} color="#a34d3a" />
      <mesh position={[0, 1.42, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[1.38, 0.99, 4]} />
        <meshStandardMaterial color="#dc5430" />
      </mesh>
    </group>
  )
}
export function Cast({ page, reaction, reduced, interact }: SceneProps & { page: number }) {
  const bunny = useRef<Group>(null!),
    star = useRef<Group>(null!),
    dust = useRef<Group>(null!)
  const ripples = useRef<Group>(null)
  const time = useRef(0)
  const elapsed = useRef(2)
  const last = useRef(reaction)
  const y = page === 3 ? 0.4 : 0
  useFrame((_, delta) => {
    if (last.current !== reaction) {
      last.current = reaction
      elapsed.current = 0
    }
    time.current += Math.min(0.05, delta)
    elapsed.current += Math.min(0.05, delta)
    const t = reduced ? 0 : time.current
    const hop = reduced ? 0 : Math.min(1, elapsed.current / 1.05)
    const bounce = Math.abs(Math.sin(hop * Math.PI * 2)) * (1 - hop)
    bunny.current.position.y = y + bounce * 0.84
    bunny.current.rotation.z = Math.sin(t * 1.7) * 0.035 + bounce * 0.15
    star.current.position.y =
      (page === 4 ? 2.72 : page === 3 ? 2.38 : 1.78) + Math.sin(t * 2) * 0.12 + bounce * 0.45
    star.current.rotation.y = hop * Math.PI * 2 - 0.23
    star.current.rotation.z = Math.sin(t * 1.6) * 0.13
    dust.current.position.y = Math.sin(t * 1.75) * 0.09
    dust.current.rotation.y = Math.sin(t * 0.5) * 0.1
    dust.current.scale.setScalar(1 + bounce * 0.14)
    if (ripples.current)
      ripples.current.scale.setScalar(0.78 + 0.14 * Math.sin(t * 2) + bounce * 0.64)
    if (page === 1) dust.current.rotation.z = bounce * 0.24
  })
  return (
    <>
      {page !== 3 && <Pine at={[-2.67, 0, -0.75]} scale={page === 1 ? 1.22 : 0.88} />}
      {page < 3 && <Pine at={[2.74, 0, -0.64]} scale={page === 1 ? 1.36 : 0.68} />}
      {page === 1 && <Pine at={[1.89, 0, -0.86]} scale={0.74} />}
      {page === 2 && (
        <group ref={ripples} position={[1.13, 0.042, 1.06]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.24 + i * 0.28, 0.268 + i * 0.28, 48]} />
              <meshBasicMaterial color="#9ef5ff" />
            </mesh>
          ))}
        </group>
      )}
      {page === 3 && (
        <>
          <Cloud at={[-2.45, 0.14, 0.5]} />
          <Cloud at={[-0.86, 0.21, 0.56]} />
          <Cloud at={[0.56, 0.57, 0.25]} />
          <Cloud at={[1.98, 1, -0.2]} />
          <Cloud at={[2.66, 1.65, -0.93]} scale={0.7} />
        </>
      )}
      {page === 4 && <Cabin />}
      {page !== 3 && <Shade x={-0.84} z={0.68} width={0.72} />}
      <group
        ref={bunny}
        position={[-0.84, y, 0.63]}
        scale={page === 3 ? 0.88 : 1}
        onClick={interact}
      >
        <Rabbit />
      </group>
      <group ref={star} position={[page === 4 ? 0.54 : 1, 1.8, 0.28]} onClick={interact}>
        <Star />
      </group>
      <group ref={dust}>
        {Array.from({ length: page === 1 ? 38 : 18 }, (_, i) => (
          <mesh
            key={i}
            position={[
              Math.sin(i * 1.7) * 3,
              0.24 + ((i * 17) % 27) * 0.09,
              Math.sin(i * 2.32) * 1.42,
            ]}
          >
            <octahedronGeometry args={[0.021 + (i % 3) * 0.013]} />
            <meshBasicMaterial color={i % 2 ? '#fff3a0' : '#ffbc48'} />
          </mesh>
        ))}
      </group>
      {page !== 3 &&
        [-3, -2.53, 2.32, 2.78, 3.1].map((x, i) => (
          <group key={i} position={[x, 0, 1 + (i % 2) * 0.5]} scale={0.7 + (i % 3) * 0.17}>
            <Bead at={[0, 0.2, 0]} size={[0.033, 0.24, 0.03]} color="#8bb959" />
            <Bead
              at={[0, 0.43, 0]}
              size={[0.123, 0.114, 0.103]}
              color={i % 2 ? '#ffe3a0' : '#ff8041'}
            />
            <Bead
              at={[-0.095, 0.18, 0]}
              size={[0.16, 0.059, 0.061]}
              angle={-0.62}
              color="#75b955"
            />
          </group>
        ))}
    </>
  )
}

export function DisplayShelf({ wood }: { wood: Texture }) {
  return (
    <>
      <Block at={[0, -2.41, -0.6]} size={[40, 0.31, 3.3]} color="#da9659" map={wood} />
      <Block at={[0, -2.33, 1.06]} size={[40, 0.045, 0.04]} color="#ffce82" />
      <Block at={[0, -2.6, -0.6]} size={[40, 0.09, 3.1]} color="#854429" />
      {[-1, 1].map((side) => (
        <group key={side}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const h = 2.2 + ((i * 3 + side + 1) % 5) * 0.34
            return (
              <group
                key={i}
                position={[side * (3.1 + i * 0.64), -2.25, -0.86]}
                rotation-z={i === 0 ? side * 0.24 : 0}
              >
                <Block
                  at={[0, h / 2, 0]}
                  size={[0.61, h, 1.56]}
                  color={
                    ['#a94732', '#336e78', '#f2af59', '#486088', '#8a5163'][(i + side + 1) % 5]
                  }
                />
                {[0.24, 0.34, h - 0.24].map((y) => (
                  <Block key={y} at={[0, y, 0.795]} size={[0.58, 0.042, 0.03]} color="#ffd47f" />
                ))}
                <Bead at={[0, h - 0.65, 0.8]} size={[0.11, 0.14, 0.03]} color="#f4c772" />
              </group>
            )
          })}
        </group>
      ))}
      <group position={[-2.43, -2.25, 0.56]} scale={0.53}>
        <Rabbit />
      </group>
      <group position={[2.35, -1.66, 0.42]} rotation-z={-0.22}>
        <Star />
      </group>
      <Pine at={[5.31, -2.25, 0.62]} scale={0.78} />
    </>
  )
}
