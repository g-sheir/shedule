import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useState, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  BackSide,
  PlaneGeometry,
} from 'three'
import { Cast } from './cast'
import { Block, DisplayShelf } from './models'
import { chapters, illustration, leapArt, type SceneProps } from './story'

import { advance, createTurn, curl, ease } from './turn'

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

// A continuous print across the binding. Each half is also used as the
// appropriate face of the moving sheet, so landing doesn't swap its colors.
function pagePrint(index: number) {
  const { paper, scene } = chapters[index]
  return painted(512, 640, (pen) => {
    pen.fillStyle = '#ffedc9'
    pen.fillRect(0, 0, 512, 640)
    const wash = pen.createLinearGradient(0, 0, 0, 640)
    wash.addColorStop(0, paper[0])
    wash.addColorStop(0.4, paper[1])
    wash.addColorStop(1, paper[2])
    pen.fillStyle = wash
    pen.fillRect(0, 12, 500, 616)
    pen.strokeStyle = '#ffd4979c'
    pen.lineWidth = 1.8
    pen.strokeRect(-6, 24, 494, 592)
    for (let i = 0; i < 60; i++) {
      const x = 18 + ((i * 137 + index * 63) % 452),
        y = 38 + ((i * i * 17) % 557)
      pen.fillStyle = i % 4 ? '#ffebaa68' : '#ffe49d'
      if (scene === 'pond') {
        pen.fillRect(x, y, 9 + (i % 6) * 7, 2)
        continue
      }
      if (scene === 'bedtime') {
        pen.fillStyle = '#fff2bf14'
        pen.fillRect(x, y, 35, 1)
        continue
      }
      pen.beginPath()
      pen.arc(x, y, 1 + (i % 3), 0, Math.PI * 2)
      pen.fill()
      if (!(i % 4)) {
        pen.fillRect(x - 7, y - 0.6, 14, 1.2)
        pen.fillRect(x - 0.6, y - 9, 1.2, 18)
      }
    }
    const binding = pen.createLinearGradient(0, 0, 52, 0)
    binding.addColorStop(0, '#0a102b99')
    binding.addColorStop(0.37, '#0a102b33')
    binding.addColorStop(1, '#0a102b00')
    pen.fillStyle = binding
    pen.fillRect(0, 0, 52, 640)
  })
}

const backdrops = chapters.map((_, i) => illustration(i))
const pageWidth = 3.55,
  depth = 4.36

function Stage({ onFail, ...scene }: SceneProps & { onFail: () => void }) {
  const { size, camera, gl } = useThree()
  const { page, reduced, interact } = scene
  const shelf = useRef<Group>(null!),
    book = useRef<Group>(null!),
    lid = useRef<Group>(null!)
  const rise = useRef(0)
  const panel = useRef<Group>(null!)
  const panelInk = useRef<MeshBasicMaterial>(null!)
  const left = useRef<MeshBasicMaterial>(null!),
    right = useRef<MeshBasicMaterial>(null!)
  const front = useRef<MeshStandardMaterial>(null!),
    back = useRef<MeshStandardMaterial>(null!)
  const leaf = useRef<Group>(null!)
  // Preload the painted spreads in the lazy theatre bundle. A page
  // change must never suspend the canvas or unmount the outgoing scene.
  const [cover, leap, ...skies] = useLoader(TextureLoader, [
    '/bunny-star.png',
    leapArt,
    ...backdrops,
  ])
  leap.colorSpace = SRGBColorSpace
  const artwork = useMemo(() => coverArt(cover.image as HTMLImageElement), [cover])
  const wood = useMemo(woodGrain, [])
  const prints = useMemo(() => chapters.map((_, i) => pagePrint(i)), [])
  const sheet = useMemo(() => new PlaneGeometry(pageWidth, depth, 44, 12), [])
  useEffect(
    () => () => {
      wood.dispose()
      artwork.dispose()
      sheet.dispose()
      prints.forEach((p) => p.dispose())
    },
    [wood, artwork, sheet, prints],
  )
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onFail)
    return () => canvas.removeEventListener('webglcontextlost', onFail)
  }, [gl, onFail])

  const turn = useRef(createTurn(page))
  const light = useRef(1)
  const [cast, setCast] = useState(page ?? 0)
  useFrame(({ invalidate }, delta) => {
    const state = turn.current
    const {
      shown,
      popup,
      turning,
      angle,
      lift,
      cover: opened,
      ...ink
    } = advance(state, page, Math.min(delta, 0.064), reduced)
    if (shown !== cast) setCast(shown)
    if (!reduced && (page !== null || state.opening > 0)) invalidate()
    const arc = Math.sin(opened * Math.PI)
    const sweep = turning ? Math.sin(angle * Math.PI) : 0
    const zoom = Math.min(size.width / (6.48 + 1.32 * opened), size.height / (5.65 + 0.34 * arc))
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    shelf.current.visible = lift < 1
    shelf.current.position.y = -lift * 5
    book.current.position.set(-1.82 * (1 - opened), -1.28 * lift - 0.16 * arc, 0)
    book.current.rotation.set(1.46 - 1.06 * lift, (1 - lift) * -0.125, 0, 'YXZ')
    lid.current.rotation.z = -(1 - opened) * Math.PI

    left.current.map = prints[ink.left]
    right.current.map = prints[ink.right]
    // A moving soft shadow follows the sheet across the binding.
    const shade = 0.42 * Math.pow(sweep, 0.65)
    left.current.color.setScalar(1 - shade * angle)
    right.current.color.setScalar(1 - shade * (1 - angle))
    leaf.current.visible = turning
    if (turning) {
      front.current.map = prints[ink.front]
      back.current.map = prints[ink.back]
      curl(sheet, angle)
    }
    const scenery = ease(popup, 0, 0.47)
    panel.current.visible = scenery > 0
    panel.current.rotation.x = ((1 - scenery) * Math.PI) / 2
    panelInk.current.opacity = ease(scenery, 0.04, 0.38)
    skies[shown].colorSpace = SRGBColorSpace
    panelInk.current.map = skies[shown]
    const night = chapters[shown].scene === 'bedtime' && scene.reaction % 2 === 1
    const target = night ? 0.29 : 1
    light.current =
      reduced || !popup ? target : target + (light.current - target) * Math.exp(-5 * delta)
    panelInk.current.color.setRGB(
      light.current,
      light.current,
      night ? light.current + 0.19 : light.current,
    )
    rise.current = ease(popup, 0.445, 1)
  }, -1)
  return (
    <>
      <hemisphereLight args={['#fff4e2', '#e2b2b4', 1.65]} />
      <directionalLight position={[-4, 6, 6]} intensity={2.15} color="#fff2de" />
      <directionalLight position={[3, 4, -3]} intensity={1.5} color="#ffcc7a" />
      <group ref={shelf} rotation-x={0.08}>
        <DisplayShelf wood={wood} />
      </group>
      <group
        ref={book}
        onClick={
          page === null
            ? undefined
            : (event) => {
                event.stopPropagation()
                if (event.delta < 8 && cast === page) interact()
              }
        }
      >
        <Block at={[1.82, -0.175, 0]} size={[3.68, 0.12, 4.55]} color="#224177" />
        <Block at={[1.79, 0.028, 0]} size={[3.55, 0.29, 4.38]} color="#ffe2a9" />
        <mesh position={[pageWidth / 2, 0.18, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[pageWidth, depth]} />
          <meshBasicMaterial ref={right} map={prints[0]} />
        </mesh>
        <group
          ref={lid}
          position-y={0.184}
          onClick={
            page === null
              ? (event) => {
                  event.stopPropagation()
                  interact()
                }
              : undefined
          }
        >
          <group position-y={-0.184}>
            <Block at={[-1.82, -0.175, 0]} size={[3.68, 0.12, 4.55]} color="#203962" />
            <Block at={[-1.79, 0.028, 0]} size={[3.55, 0.29, 4.38]} color="#ffe2a9" />
            <mesh position={[-1.82, -0.24, 0]} rotation={[Math.PI / 2, 0, Math.PI]}>
              <planeGeometry args={[3.61, 4.51]} />
              <meshBasicMaterial map={artwork} />
            </mesh>
            <mesh position={[-pageWidth / 2, 0.18, 0]} rotation-x={-Math.PI / 2} scale-x={-1}>
              <planeGeometry args={[pageWidth, depth]} />
              <meshBasicMaterial ref={left} map={prints[0]} />
            </mesh>
          </group>
        </group>
        <group position-y={0.19} ref={leaf}>
          <mesh geometry={sheet} frustumCulled={false}>
            <meshStandardMaterial ref={front} map={prints[0]} roughness={0.94} />
          </mesh>
          <mesh geometry={sheet} frustumCulled={false}>
            <meshStandardMaterial ref={back} map={prints[0]} roughness={0.94} side={BackSide} />
          </mesh>
        </group>
        <group ref={panel} position={[0, 0.201, -2.035]}>
          <mesh position-y={1.62}>
            <planeGeometry args={[6.96, 3.24]} />
            <meshBasicMaterial
              ref={panelInk}
              map={skies[0]}
              side={DoubleSide}
              transparent
              alphaTest={0.05}
            />
          </mesh>
        </group>
        <group position-y={0.193}>
          <Cast {...scene} key={cast} page={cast} rise={rise} leap={leap} />
        </group>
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
