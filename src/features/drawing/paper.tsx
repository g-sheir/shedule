import { useRef, useState, type PointerEvent } from 'react'
import { Download, Eye, EyeOff, Undo2, Eraser } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import type { Lesson } from './lessons'

const palette = {
  墨绿: '#29463f',
  珊瑚红: '#e95b68',
  橙黄: '#ef9a29',
  草绿: '#5fa052',
  海蓝: '#4084cd',
  紫色: '#9662bd',
}

type Stroke = { color: string; path: string }

export function Guide({
  lesson,
  at,
  hide = false,
}: {
  lesson: Lesson
  at?: number
  hide?: boolean
}) {
  return (
    <svg
      className="draw-guide"
      viewBox="0 0 240 200"
      fill="none"
      strokeWidth={at === undefined ? 3.4 : 2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {!hide &&
        lesson.steps.map((step, i) => (
          <g
            key={lesson.animal + i}
            stroke={at === undefined ? '#36433e' : i === at ? '#dd6859' : '#406c61'}
            opacity={at === undefined ? 1 : i > at ? 0.14 : i === at ? 0.85 : 0.5}
          >
            {step.paths.map((d, j) => (
              <path
                key={j}
                d={d}
                pathLength={1}
                className={at === i ? 'draw-now' : undefined}
                style={at === i ? { animationDelay: j * 0.48 + 's' } : undefined}
                fill={
                  at === undefined && (d.endsWith('Z') || (i < 2 && j === 0))
                    ? (step.colors?.[j] ?? 'none')
                    : 'none'
                }
              />
            ))}
          </g>
        ))}
    </svg>
  )
}

function save(lesson: Lesson, strokes: Stroke[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  ctx.scale(6, 6)
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 240, 200)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2.6
  // A blank sheet downloads a printable outline. Never bake the tracing guide into a child's work.
  const lines = strokes.length
    ? strokes
    : lesson.steps.flatMap((step) => step.paths.map((path) => ({ path, color: palette.墨绿 })))
  for (const line of lines) {
    ctx.strokeStyle = line.color
    ctx.stroke(new Path2D(line.path))
  }
  const link = document.createElement('a')
  link.download = lesson.animal + (strokes.length ? '我的画' : '描画线稿') + '.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}

const empty: Stroke[] = []
export function Paper({ lesson, at }: { lesson: Lesson; at: number }) {
  const [color, setColor] = useState<string>(palette.墨绿)
  const [hide, setHide] = useState(false)
  const [pages, setPages] = useState(new Map<Lesson, Stroke[]>())
  const strokes = pages.get(lesson) ?? empty
  const drawing = useRef<number | null>(null)
  const [current, setCurrent] = useState<(Stroke & { lesson: Lesson }) | null>(null)
  const [cleared, setCleared] = useState<{ lesson: Lesson; strokes: Stroke[] } | null>(null)
  function update(next: Stroke[]) {
    setPages((prev) => new Map(prev).set(lesson, next))
  }
  function point(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - rect.left) * 240) / rect.width
    const y = ((event.clientY - rect.top) * 200) / rect.height
    return x.toFixed(1) + ' ' + y.toFixed(1)
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || drawing.current !== null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = event.pointerId
    setCurrent({ lesson, color, path: 'M' + point(event) + ' l0.01 0' })
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (drawing.current !== event.pointerId) return
    const next = ' L' + point(event)
    setCurrent((prev) => prev && { ...prev, path: prev.path + next })
  }
  function finish(event: PointerEvent<SVGSVGElement>) {
    if (drawing.current !== event.pointerId) return
    drawing.current = null
    if (current?.lesson === lesson) update([...strokes, current])
    setCurrent(null)
  }
  const restore = cleared?.lesson === lesson ? cleared.strokes : empty
  return (
    <div className="draw-paper">
      <div className="draw-tools">
        <div className="draw-colors" role="group" aria-label="画笔颜色">
          {Object.entries(palette).map(([label, value]) => (
            <Button
              key={value}
              aria-label={label}
              aria-pressed={color === value}
              onClick={() => setColor(value)}
            >
              <span style={{ backgroundColor: value }} />
            </Button>
          ))}
        </div>
        <div>
          <Button
            aria-label="撤销"
            title="撤销"
            disabled={!strokes.length && !restore.length}
            onClick={() => {
              if (strokes.length) update(strokes.slice(0, -1))
              else {
                update(restore)
                setCleared(null)
              }
            }}
          >
            <Undo2 />
          </Button>
          <Button
            aria-label="清空画板"
            title="清空画板"
            disabled={!strokes.length}
            onClick={() => {
              setCleared({ lesson, strokes })
              update([])
            }}
          >
            <Eraser />
          </Button>
          <Button
            aria-label={hide ? '显示描线' : '隐藏描线'}
            title={hide ? '显示描线' : '隐藏描线'}
            onClick={() => setHide(!hide)}
          >
            {hide ? <EyeOff /> : <Eye />}
          </Button>
        </div>
      </div>
      <div className="draw-surface">
        <Guide lesson={lesson} at={at} hide={hide} />
        <svg
          className="draw-ink"
          aria-label={lesson.animal + '跟画板'}
          role="img"
          viewBox="0 0 240 200"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onLostPointerCapture={finish}
          onPointerCancel={finish}
        >
          {strokes.map((line, i) => (
            <path key={i} d={line.path} stroke={line.color} />
          ))}
          {current?.lesson === lesson && <path d={current.path} stroke={current.color} />}
        </svg>
      </div>
      <div className="draw-save">
        <span>
          {hide
            ? '自由画画'
            : at === lesson.steps.length
              ? '完成啦，给作品添点颜色吧'
              : '沿着红色线条描一描'}
        </span>
        <Button onClick={() => save(lesson, strokes)}>
          <Download />
          {strokes.length ? '保存作品' : '下载线稿'}
        </Button>
      </div>
    </div>
  )
}
