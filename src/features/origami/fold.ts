export type Point = [number, number]
export type Fold = { from: Point; to: Point; behind?: boolean; reopen?: boolean; pair?: boolean }
export type Layer = { points: Point[]; back: boolean }

// A fold is the perpendicular bisector between the moving corner and its target.
// Clip every paper layer at that crease before rotating its moving part.
export function hinge({ from, to }: Fold) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  const nx = dx / length,
    ny = dy / length
  const distance = ([x, y]: Point) => (x - from[0]) * nx + (y - from[1]) * ny - length / 2
  return { nx, ny, distance }
}

const epsilon = 1e-6
function clip(points: Point[], distance: (p: Point) => number) {
  const result: Point[] = []
  let last = points.at(-1)!
  for (const next of points) {
    const a = distance(last),
      b = distance(next)
    if ((a > epsilon && b < -epsilon) || (a < -epsilon && b > epsilon)) {
      const t = a / (a - b)
      result.push([last[0] + (next[0] - last[0]) * t, last[1] + (next[1] - last[1]) * t])
    }
    if (b >= -epsilon) result.push(next)
    last = next
  }
  return result.length >= 3 ? result : []
}

export function split(layers: Layer[], fold: Fold) {
  const { nx, ny, distance } = hinge(fold)
  const still: Layer[] = [],
    moving: Layer[] = [],
    edge: Point[] = []
  for (const layer of layers) {
    const fixed = clip(layer.points, distance)
    const flap = clip(layer.points, (p) => -distance(p))
    if (fixed.length) still.push({ ...layer, points: fixed })
    if (flap.length) moving.push({ ...layer, points: flap })
    edge.push(...fixed.filter((p) => Math.abs(distance(p)) < epsilon))
  }
  const along = ([x, y]: Point) => y * nx - x * ny
  edge.sort((a, b) => along(a) - along(b))
  return { still, moving, edge: [edge[0], edge.at(-1)!], nx, ny, distance }
}

export function turn(plane: ReturnType<typeof split>, progress: number, behind = false) {
  const { nx, ny, distance, still, moving } = plane
  const angle = progress * Math.PI
  const reverse = progress >= 0.5
  const parts = moving.map((layer) => ({
    back: reverse ? !layer.back : layer.back,
    points: layer.points.map((p): Point => {
      const radius = -distance(p)
      const shift = radius * (1 - Math.cos(angle))
      const height = radius * Math.sin(angle) * (behind ? -1 : 1)
      // Perspective around the centre of the page, with a slight overhead tilt.
      const scale = 550 / (550 - height)
      return [(p[0] + nx * shift) * scale, (p[1] + ny * shift - height * 0.16) * scale]
    }),
  }))
  if (reverse) parts.reverse()
  return behind ? [...parts, ...still] : [...still, ...parts]
}

export function applyFold(layers: Layer[], fold: Fold) {
  return fold.reopen ? layers : turn(split(layers, fold), 1, fold.behind)
}
