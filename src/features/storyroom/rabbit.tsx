import { useLoader } from '@react-three/fiber'
import { Shape, SRGBColorSpace, TextureLoader } from 'three'
import { rabbitArt } from './story'

// The die follows the printed fur and scarf, leaving a narrow ivory cut edge.
// The pivot is under the feet so the entire card can hinge down into the book.
function rabbitDie() {
  const shape = new Shape()
  const unit = 2.62 / 1254
  const x = (n: number) => (n - 715) * unit
  const y = (n: number) => (1244 - n) * unit
  const curve = (a: number, b: number, c: number, d: number, e: number, f: number) =>
    shape.bezierCurveTo(x(a), y(b), x(c), y(d), x(e), y(f))
  shape.moveTo(x(414), y(1196))
  curve(414, 1160, 440, 1135, 463, 1120)
  curve(414, 1085, 403, 1041, 394, 995)
  curve(252, 990, 211, 841, 381, 824)
  curve(413, 824, 429, 837, 451, 847)
  curve(470, 829, 481, 817, 490, 805)
  curve(310, 843, 254, 997, 139, 942)
  curve(28, 890, 9, 788, 125, 739)
  curve(12, 765, -4, 564, 115, 534)
  curve(283, 505, 359, 655, 502, 543)
  curve(459, 494, 464, 406, 506, 325)
  curve(339, 435, 180, 610, 43, 491)
  curve(-47, 410, 149, 183, 377, 222)
  curve(218, 69, 234, 270, 163, 204)
  curve(131, 110, 307, -199, 629, 171)
  curve(677, 32, 778, 55, 796, 122)
  curve(915, 133, 960, 211, 965, 294)
  curve(1058, 317, 1071, 432, 963, 504)
  curve(1123, 351, 1304, 496, 992, 728)
  curve(1056, 843, 1028, 1044, 906, 1128)
  curve(1039, 1234, 827, 1286, 722, 1219)
  curve(687, 1198, 697, 1176, 699, 1154)
  curve(669, 1164, 656, 1164, 642, 1165)
  curve(733, 1280, 399, 1275, 414, 1196)
  return shape
}

const die = rabbitDie()
const edging = {
  depth: 0.072,
  bevelSize: 0.012,
  bevelThickness: 0.012,
  bevelSegments: 2,
  curveSegments: 12,
}

export function Rabbit() {
  const print = useLoader(TextureLoader, rabbitArt)
  print.colorSpace = SRGBColorSpace
  return (
    <group rotation={[-0.22, -0.09, 0, 'YXZ']}>
      <mesh position-z={-0.078}>
        <extrudeGeometry args={[die, edging]} />
        <meshStandardMaterial color="#ffe7c1" roughness={0.96} />
      </mesh>
      <mesh position={[-0.184, 1.289, 0.01]}>
        <planeGeometry args={[2.62, 2.62]} />
        <meshBasicMaterial map={print} alphaTest={0.1} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
