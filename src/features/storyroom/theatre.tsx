import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type Mesh,
  type PlaneGeometry,
} from 'three'
import { Cast, Block, DisplayShelf } from './models'
import { landscape } from './landscape'
import { chapters, type SceneProps } from './story'

function painted(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function woodGrain() {
  return painted(1024, 256, (pen) => {
    pen.fillStyle = '#ffe5c5'
    pen.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 270; i++) {
      pen.strokeStyle = i % 2 ? '#80533635' : '#ffffef50'
      pen.lineWidth = (i % 4) * 0.4
      pen.beginPath()
      for (let x = 0; x <= 1024; x += 8)
        pen.lineTo(x, i + Math.cos(i * 0.09 + x * 0.036) * 1.5 + Math.cos(x * 0.024 + i * 0.11) * 3)
      pen.stroke()
    }
  })
}

function coverArt(image: HTMLImageElement) {
  return painted(768, 960, (pen) => {
    const width = image.height * 0.8
    pen.drawImage(image, (image.width - width) / 2, 0, width, image.height, 0, 0, 768, 960)
    pen.strokeStyle = '#ffdb8f'
    pen.lineWidth = 3
    pen.strokeRect(17, 17, 734, 926)
    pen.fillStyle = '#ffdf9c'
    pen.textAlign = 'center'
    pen.font = '600 28px serif'
    pen.fillText('✦   小 芽 故 事 馆   ✦', 384, 88)
    pen.font = 'bold 72px "Songti SC", serif'
    pen.fillText('小兔子的', 384, 192)
    pen.font = 'bold 102px "Songti SC", serif'
    pen.fillText('星空冒险', 384, 318)
  })
}

// Curl a subdivided page around the spine, keeping its bound edge fixed.
function bendPage(geometry: PlaneGeometry, progress: number) {
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const s = uv.getX(i)
    const a = progress * Math.PI - Math.sin(progress * Math.PI) * s * 0.56
    position.setXYZ(i, 3.55 * s * Math.cos(a), 3.55 * s * Math.sin(a), 4.36 * (0.5 - uv.getY(i)))
  }
  position.needsUpdate = true
  geometry.computeVertexNormals()
}

function PopUp({
  scene,
  index,
  scale,
}: {
  scene: SceneProps
  index: number
  scale: React.RefObject<Group>
}) {
  const texture = useLoader(TextureLoader, landscape(index))
  texture.colorSpace = SRGBColorSpace
  return (
    <group ref={scale} position-y={0.193}>
      <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[6.92, 4.16]} />
        <meshStandardMaterial color={chapters[index].land[2]} roughness={0.85} />
      </mesh>
      <Block at={[0, 0.008, 0]} size={[0.032, 0.009, 4.18]} color="#162747" />
      <mesh position={[0, 1.55, -1.83]}>
        <planeGeometry args={[6.86, 3.16]} />
        <meshBasicMaterial map={texture} alphaTest={0.5} />
      </mesh>
      <Cast key={index} {...scene} page={index} />
    </group>
  )
}

function Stage({ onFail, ...scene }: SceneProps & { onFail: () => void }) {
  const { size, camera, gl } = useThree()
  const { page, reduced, interact } = scene
  const shelf = useRef<Group>(null!),
    book = useRef<Group>(null!),
    lid = useRef<Group>(null!)
  const upright = useRef<Group>(null!),
    leaf = useRef<Mesh<PlaneGeometry>>(null!)
  const cover = useLoader(TextureLoader, '/bunny-star.png')
  const artwork = useMemo(() => coverArt(cover.image as HTMLImageElement), [cover])
  const wood = useMemo(woodGrain, [])
  useEffect(
    () => () => {
      wood.dispose()
      artwork.dispose()
    },
    [wood, artwork],
  )
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onFail)
    return () => canvas.removeEventListener('webglcontextlost', onFail)
  }, [gl, onFail])
  const motion = useRef({
    previous: page,
    opening: page === null ? 0 : 1,
    progress: 1,
    direction: 1,
  })
  useLayoutEffect(() => {
    const state = motion.current
    if (page !== null && state.previous !== null && page !== state.previous) {
      state.direction = Math.sign(page - state.previous)
      state.progress = 0
    } else state.progress = 1
    state.previous = page
  }, [page])
  useFrame(({ invalidate }, delta) => {
    const state = motion.current
    const dt = reduced ? 1 : Math.min(0.07, delta)
    state.opening = Math.max(0, Math.min(1, state.opening + (page === null ? -1 : 1) * dt * 1.26))
    state.progress = Math.min(1, state.progress + dt * 1.38)
    const open = (1 - Math.cos(state.opening * Math.PI)) * 0.5
    const zoom = Math.min(size.width / (5.8 + 2 * open), size.height / 5.55)
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    // The shelf is still. Only animate while opening, closing or reading.
    if (!reduced && (page !== null || open > 0)) invalidate()
    shelf.current.visible = open < 1
    shelf.current.position.y = -open * 5
    book.current.position.set(-1.82 * (1 - open), -open * 1.17, 0)
    book.current.rotation.set(1.46 - open * 1.06, (1 - open) * -0.125, 0, 'YXZ')
    lid.current.rotation.z = -(1 - open) * Math.PI
    leaf.current.visible = state.progress < 1
    if (leaf.current.visible)
      bendPage(leaf.current.geometry, state.direction > 0 ? state.progress : 1 - state.progress)
    if (upright.current) {
      const t = Math.max(0, Math.min(1, (Math.min(open, state.progress) - 0.56) / 0.44))
      upright.current.visible = t > 0
      upright.current.scale.y = 1 - (1 - t) ** 3
    }
  })
  return (
    <>
      <hemisphereLight args={['#fff4e2', '#e2b2b4', 1.65]} />
      <directionalLight position={[-4, 6, 6]} intensity={2.15} color="#fff2de" />
      <directionalLight position={[3, 4, -3]} intensity={1.5} color="#ffcc7a" />
      <group ref={shelf} rotation-x={0.08}>
        <DisplayShelf wood={wood} />
      </group>
      <group ref={book}>
        <Block at={[1.82, -0.175, 0]} size={[3.68, 0.12, 4.55]} color="#224177" />
        <Block at={[1.79, 0.028, 0]} size={[3.55, 0.29, 4.38]} color="#ffe2a9" />
        <group ref={lid} onClick={page === null ? interact : undefined}>
          <Block at={[-1.82, -0.175, 0]} size={[3.68, 0.12, 4.55]} color="#203962" />
          <Block at={[-1.79, 0.028, 0]} size={[3.55, 0.29, 4.38]} color="#ffe2a9" />
          <mesh position={[-1.82, -0.24, 0]} rotation={[Math.PI / 2, 0, Math.PI]}>
            <planeGeometry args={[3.61, 4.51]} />
            <meshBasicMaterial map={artwork} />
          </mesh>
        </group>
        <mesh position={[0, 0.208, 0]} ref={leaf} frustumCulled={false}>
          <planeGeometry args={[3.55, 4.36, 30, 1]} />
          <meshStandardMaterial color="#ffe8bf" side={DoubleSide} />
        </mesh>
        {page !== null && <PopUp scene={scene} index={page} scale={upright} />}
      </group>
    </>
  )
}

export default function Theatre(props: SceneProps & { onFail: () => void }) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 12], near: 0.1, far: 35 }}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true }}
      frameloop="demand"
    >
      <Stage {...props} />
    </Canvas>
  )
}
