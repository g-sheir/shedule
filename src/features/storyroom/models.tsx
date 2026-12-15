import { Rabbit } from './rabbit'
import { useMemo } from 'react'
import { Shape, type Texture } from 'three'

type V = [number, number, number]
export function Block({ at, size, color, map }: { at: V; size: V; color: string; map?: Texture }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} map={map} roughness={0.85} />
    </mesh>
  )
}
export function Bead({
  at,
  size,
  color,
  angle = 0,
}: {
  at: V
  size: V
  color: string
  angle?: number
}) {
  return (
    <mesh position={at} scale={size} rotation-z={angle}>
      <sphereGeometry args={[1, 22, 16]} />
      <meshStandardMaterial color={color} roughness={0.78} />
    </mesh>
  )
}
export function Shade({ x, z, width }: { x: number; z: number; width: number }) {
  return (
    <mesh position={[x, 0.025, z]} scale={[width, 0.36, 1]} rotation-x={-Math.PI / 2}>
      <circleGeometry args={[1, 32]} />
      <meshBasicMaterial color="#261937" transparent opacity={0.24} depthWrite={false} />
    </mesh>
  )
}
export function Star({ glowing }: { glowing?: boolean }) {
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
        <meshStandardMaterial
          color="#ffcc37"
          emissive="#d47800"
          emissiveIntensity={glowing === undefined ? 0.65 : glowing ? 2.6 : 0.02}
        />
      </mesh>
      {glowing === undefined &&
        [-1, 1].map((i) => (
          <Bead
            key={i}
            at={[i * 0.123, 0.037, 0.179]}
            size={[0.032, 0.052, 0.02]}
            color="#4f2c22"
          />
        ))}
      {glowing === undefined && (
        <pointLight position={[-0.2, 0.1, 0.5]} intensity={3.4} distance={3.1} color="#ffcd69" />
      )}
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
      <group position={[-2.48, -2.25, 0.56]} scale={0.487}>
        <Rabbit />
      </group>
      <group position={[2.35, -1.66, 0.42]} rotation-z={-0.22}>
        <Star />
      </group>
      <Pine at={[5.31, -2.25, 0.62]} scale={0.78} />
    </>
  )
}
