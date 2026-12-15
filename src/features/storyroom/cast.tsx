import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  InstancedMesh,
  Object3D,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Texture,
} from 'three'
import { Bead, Cloud, Shade, Star } from './models'
import { Rabbit } from './rabbit'
import { chapters, type SceneProps } from './story'
import { ease } from './turn'

type Placement = { x: number; z: number; scale?: number }

function Blossom({ x, z, scale = 1, lily = false }: { lily?: boolean } & Placement) {
  const petals = lily ? 9 : 7
  return (
    <group position={[x, 0, z]} scale={scale}>
      {lily ? (
        <Bead at={[0, 0.045, 0]} size={[0.64, 0.05, 0.49]} color="#458471" />
      ) : (
        <>
          <Bead at={[0, 0.32, 0]} size={[0.023, 0.36, 0.023]} color="#87a549" />
          <Bead at={[-0.12, 0.29, 0]} size={[0.22, 0.066, 0.086]} angle={-0.58} color="#aad156" />
          <Bead at={[0.11, 0.18, 0]} size={[0.2, 0.064, 0.09]} angle={0.46} color="#719739" />
        </>
      )}
      <group
        position-y={lily ? 0.14 : 0.65}
        rotation-x={lily ? -Math.PI / 2 : -0.47}
        rotation-z={x * 0.76}
      >
        {Array.from({ length: petals }, (_, i) => (
          <group key={i} rotation-z={(i * Math.PI * 2) / petals}>
            <mesh
              position={[0, lily ? 0.18 : 0.14, lily ? 0.13 : 0]}
              rotation-x={lily ? 0.64 : 0.12}
              scale={lily ? [0.12, 0.26, 0.06] : [0.076, 0.146, 0.044]}
            >
              <sphereGeometry args={[1, 12, 8]} />
              <meshStandardMaterial color={lily ? '#ffb6d7' : '#fffbe3'} />
            </mesh>
          </group>
        ))}
        <Bead at={[0, 0, 0.04]} size={[0.106, 0.106, 0.07]} color="#ffac29" />
      </group>
    </group>
  )
}

function Mushroom({ x, z, scale = 1 }: Placement) {
  return (
    <group position={[x, 0, z]} scale={scale} rotation-z={x * 0.067}>
      <Bead at={[0, 0.32, 0]} size={[0.144, 0.45, 0.144]} color="#ffde99" />
      <Bead at={[0, 0.66, 0]} size={[0.44, 0.106, 0.44]} color="#ffc45d" />
      <mesh position-y={0.66} scale={[0.47, 0.38, 0.47]}>
        <sphereGeometry args={[1, 24, 12, 0, 2 * Math.PI, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#cc481f" />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} rotation-y={i * 0.7854}>
          <Bead
            at={[0, 0.79 + (i % 2) * 0.12, i % 2 ? 0.344 : 0.434]}
            size={[0.046, 0.045, 0.033]}
            color="#fff1bf"
          />
        </group>
      ))}
    </group>
  )
}

function Forest({ reaction, reduced }: Pick<SceneProps, 'reaction' | 'reduced'>) {
  const dots = useRef<InstancedMesh>(null!),
    halos = useRef<InstancedMesh>(null!)
  const particle = useMemo(() => new Object3D(), [])
  const seconds = useRef(0),
    last = useRef(0)
  const count = 31
  useFrame((_, dt) => {
    if (last.current !== reaction) {
      seconds.current = 0
      last.current = reaction
    }
    seconds.current += Math.min(dt, 0.06)
    const t = reduced ? 0 : seconds.current
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1)
      const pulse = reaction ? (reduced ? 0.47 : Math.exp(-(((t * 0.54 - u) / 0.14) ** 2))) : 0
      particle.position.set(
        0.42 + 1.35 * Math.sin(u * 6.9) - 2.17 * u,
        0.145 + u ** 3 * 1.64 + 0.068 * Math.sin(2 * t + i) + 0.26 * pulse,
        1.86 - 3.6 * u,
      )
      particle.scale.setScalar(0.74 + 0.23 * Math.sin(i * 12 + t * 3) + 1.65 * pulse)
      particle.updateMatrix()
      dots.current.setMatrixAt(i, particle.matrix)
      halos.current.setMatrixAt(i, particle.matrix)
    }
    dots.current.instanceMatrix.needsUpdate = true
    halos.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <Mushroom x={-2.59} z={0.5} scale={1.12} />
      <Mushroom x={-1.98} z={1} scale={0.65} />
      <Mushroom x={2.7} z={1.15} scale={0.81} />
      <instancedMesh ref={dots} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[0.044, 8, 6]} />
        <meshBasicMaterial color="#fff7a4" />
      </instancedMesh>
      <instancedMesh ref={halos} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[0.112, 8, 6]} />
        <meshBasicMaterial color="#ffaf20" transparent opacity={0.32} depthWrite={false} />
      </instancedMesh>
    </>
  )
}

function Pond({ reaction, reduced }: Pick<SceneProps, 'reaction' | 'reduced'>) {
  const waves = useRef<Group>(null!)
  const elapsed = useRef(0)
  useFrame((_, dt) => {
    if (reduced) return
    elapsed.current += Math.min(dt, 0.06)
    waves.current.children.forEach((mesh, i) => {
      const ring = mesh as Mesh<never, MeshBasicMaterial>
      const age = (elapsed.current * (reaction ? 0.56 : 0.23) + i / 4) % 1
      ring.scale.setScalar(0.12 + age * (reaction ? 1.85 : 1.34))
      ring.material.opacity = (1 - age) * 0.95
    })
  })
  return (
    <>
      <Blossom lily x={-2.6} z={0.71} />
      <Blossom lily x={-1.74} z={1.33} scale={0.72} />
      <Blossom lily x={2.5} z={0.37} scale={1.2} />
      <group ref={waves} position={[0.14, 0.062, -0.1]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} scale={0.36 + i * 0.37}>
            <ringGeometry args={[0.975, 1, 72]} />
            <meshBasicMaterial
              color={reaction ? '#ffe690' : '#afdfff'}
              transparent
              opacity={0.71}
            />
          </mesh>
        ))}
      </group>
    </>
  )
}

// A brass star mobile on the nightstand. Its lights appear as the lamp goes out.
function NightLights({ off }: { off: boolean }) {
  const points = [
    [-2.95, 0.24],
    [-2.26, 0.72],
    [-1.66, 0.36],
    [-1.12, 0.94],
    [-0.53, 0.69],
    [0.27, 1.11],
    [0.86, 0.68],
  ]
  return (
    <group position-z={1.12} rotation-x={-0.35}>
      {points.map(([x, y], i) => {
        const [dx, dy] = points[i + 1] ?? [x, y]
        return (
          <group key={i} position={[x, y, 0]}>
            {i < points.length - 1 && (
              <mesh
                position={[(dx - x) / 2, (dy - y) / 2, 0]}
                rotation-z={Math.atan2(dy - y, dx - x)}
              >
                <boxGeometry args={[Math.hypot(dx - x, dy - y), 0.014, 0.014]} />
                <meshBasicMaterial color={off ? '#ffcd65' : '#bb8452'} />
              </mesh>
            )}
            <group scale={i === 1 ? 0.47 : 0.17} rotation-z={-0.18 + i * 0.33}>
              <Star glowing={off} />
            </group>
          </group>
        )
      })}
    </group>
  )
}

function Bedside({ off }: { off: boolean }) {
  return (
    <group position={[2.38, 0, 0.46]}>
      <Shade x={0} z={0} width={0.59} />
      <Bead at={[0, 0.126, 0]} size={[0.45, 0.11, 0.44]} color="#b57138" />
      <Bead at={[0, 0.47, 0]} size={[0.081, 0.43, 0.081]} color="#bd7434" />
      <mesh position-y={0.91}>
        <cylinderGeometry args={[0.26, 0.52, 0.59, 28]} />
        <meshStandardMaterial
          color={off ? '#53506f' : '#ffe095'}
          emissive={off ? '#171324' : '#ffb355'}
          emissiveIntensity={0.76}
        />
      </mesh>
      <Bead at={[0, 1.23, 0]} size={[0.07, 0.09, 0.07]} color="#efa746" />
      {!off && (
        <pointLight color="#ffb441" intensity={2.2} distance={2.8} position={[0, 0.57, 0]} />
      )}
    </group>
  )
}

type CastProps = Pick<SceneProps, 'reaction' | 'reduced'> & {
  page: number
  rise: RefObject<number>
  leap: Texture
}

export function Cast({ page, rise, reaction, reduced, leap }: CastProps) {
  const { scene } = chapters[page]
  const meadow = scene === 'meadow',
    sky = scene === 'sky'
  const props = useRef<Group>(null!),
    bunny = useRef<Group>(null),
    star = useRef<Group>(null)
  const last = useRef(0),
    age = useRef(10),
    time = useRef(0)
  useFrame((_, dt) => {
    const open = rise.current
    props.current.visible = open > 0
    props.current.scale.y = Math.max(0.001, open)
    if (last.current !== reaction) {
      last.current = reaction
      age.current = 0
    }
    const step = Math.min(dt, 0.05)
    age.current += step
    time.current += step
    const t = reduced ? 0 : time.current
    const p = reduced ? 1 : Math.min(1, age.current / (sky ? 1.68 : 1.04))
    const bounce = 4 * p * (1 - p)
    if (bunny.current) {
      const actor = bunny.current
      actor.visible = open > 0
      if (sky) {
        const crossing = reaction ? ease(p) : 0
        actor.position.set(
          -1.1 + crossing * 1.65,
          (1.33 + 0.68 * crossing + 0.49 * bounce + 0.06 * Math.sin(t * 2)) * open,
          0.36,
        )
        actor.rotation.x = -0.4 - (1 - open) * 1.1
        actor.rotation.z = 0.08 + 0.13 * Math.cos(p * Math.PI)
      } else {
        actor.position.y = 0.035 + bounce * 0.57 * open
        actor.rotation.x = (open - 1) * (Math.PI / 2 - 0.22) - bounce * 0.09
        actor.rotation.z = Math.sin(t * 1.3) * 0.023 + 0.079 * Math.sin(2 * Math.PI * p)
      }
    }
    if (star.current) {
      const light = star.current
      light.visible = open > 0
      light.position.y =
        ((sky ? 2.5 : 0.72) +
          0.09 * Math.sin(t * 2) +
          bounce * 0.46 +
          (meadow && reaction ? ease(p) : 0)) *
        open
      light.rotation.z = 0.13 * Math.cos(t * 1.7)
      light.rotation.y = ease(p) * Math.PI * 2 - 0.17
      light.scale.setScalar((sky ? 0.68 : 0.85) * open)
    }
  })
  return (
    <>
      <group ref={props}>
        {meadow && (
          <>
            <Shade x={-0.84} z={0.68} width={0.73} />
            <Blossom x={-2.83} z={0.28} scale={1.34} />
            <Blossom x={-2.38} z={1.1} scale={0.83} />
            <Blossom x={2.24} z={0.86} scale={1.32} />
            <Blossom x={2.86} z={0.3} />
            <Blossom x={1.79} z={1.5} scale={0.75} />
          </>
        )}
        {scene === 'trail' && <Forest reaction={reaction} reduced={reduced} />}
        {scene === 'pond' && <Pond key={reaction} reaction={reaction} reduced={reduced} />}
        {sky && (
          <>
            <Cloud at={[-2.37, 0.2, 0.72]} />
            <Cloud at={[-0.72, 0.35, 0.35]} scale={0.75} />
            <Cloud at={[0.8, 0.51, 0.32]} scale={0.84} />
            <Cloud at={[2.35, 0.75, -0.23]} />
          </>
        )}
        {scene === 'bedtime' && (
          <>
            <Bedside off={reaction % 2 === 1} />
            <NightLights off={reaction % 2 === 1} />
          </>
        )}
      </group>
      {meadow && (
        <group ref={bunny} position={[-0.84, 0, 0.71]}>
          <Rabbit />
        </group>
      )}
      {sky && (
        <group ref={bunny}>
          <mesh>
            <planeGeometry args={[3.22, 1.81]} />
            <meshBasicMaterial map={leap} transparent alphaTest={0.1} depthWrite={false} />
          </mesh>
        </group>
      )}
      {(meadow || sky) && (
        <group ref={star} position={[sky ? 2.23 : 1, 1, 0.23]}>
          <Star />
        </group>
      )}
    </>
  )
}
