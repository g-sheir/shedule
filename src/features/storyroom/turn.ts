import type { PlaneGeometry } from 'three'

function ramp(t: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (t - start) / (end - start)))
}

// All times on a turn share the same clock so the pop-up never crosses the leaf.
export function ease(t: number, start = 0, end = 1) {
  const x = ramp(t, start, end)
  return x * x * (3 - 2 * x)
}

export function createTurn(page: number | null) {
  return { from: page ?? 0, to: page ?? 0, progress: 1, opening: page === null ? 0 : 1 }
}

export function advance(
  turn: ReturnType<typeof createTurn>,
  target: number | null,
  seconds: number,
  reduced: boolean,
) {
  if (reduced) Object.assign(turn, createTurn(target))
  if (turn.progress === 1) {
    if (turn.opening === 0 && target !== null) turn.from = turn.to = target
    if (target !== null && target !== turn.to && turn.opening === 1) {
      turn.from = turn.to
      turn.to = target
      turn.progress = 0
    }
    turn.opening = Math.max(
      0,
      Math.min(1, turn.opening + ((target === null ? -1 : 1) * seconds) / 1.16),
    )
  }
  // A rapid reversal travels along the same arc. Further taps are coalesced
  // to the latest requested chapter once this sheet has landed.
  if (turn.progress < 1) {
    turn.progress = Math.max(
      0,
      Math.min(1, turn.progress + ((target === turn.from ? -1 : 1) * seconds) / 1.16),
    )
    if (turn.progress === 0) {
      turn.to = turn.from
      turn.progress = 1
    }
  }
  const p = turn.progress
  const foldEnd = 0.255,
    land = 0.733
  const paper = ease(p, foldEnd, land)
  const popup = (1 - ramp(p, 0, foldEnd) + ramp(p, land, 1)) * ramp(turn.opening, 0.76, 1)
  const shown = p < 0.5 ? turn.from : turn.to
  const forward = turn.to > turn.from
  const turning = paper > 0 && paper < 1
  return {
    shown,
    popup,
    turning,
    angle: forward ? paper : 1 - paper,
    left: turning ? (forward ? turn.from : turn.to) : shown,
    right: turning ? (forward ? turn.to : turn.from) : shown,
    // The front of a lifted right-hand sheet belongs to the earlier spread.
    front: forward ? turn.from : turn.to,
    back: forward ? turn.to : turn.from,
    lift: ease(turn.opening, 0, 0.58),
    cover: ease(turn.opening, 0.28, 0.8),
  }
}

// Integrate the tangent along each strip instead of rotating each vertex
// independently. Every strip stays the same length, even at maximum curl.
export function curl(geometry: PlaneGeometry, phase: number) {
  const { position } = geometry.attributes
  const { width, height, widthSegments: cols, heightSegments: rows } = geometry.parameters
  const step = width / cols
  const bow = Math.sin(phase * Math.PI) ** 1.4
  for (let row = 0; row <= rows; row++) {
    const v = row / rows
    const start = row * (cols + 1)
    const z = (v - 0.5) * height
    let x = 0,
      y = 0
    position.setXYZ(start, x, y, z)
    for (let col = 1; col <= cols; col++) {
      const u = (col - 0.5) / cols
      // The near corner leads; at mid-turn gravity pulls the free edge down.
      const a = phase * Math.PI + bow * ((0.52 - u) * 1.64 + (v - 0.5) * 0.35 + 0.055)
      x += step * Math.cos(a)
      y += step * Math.sin(a)
      position.setXYZ(start + col, x, y, z)
    }
  }
  position.needsUpdate = true
  geometry.computeVertexNormals()
}
