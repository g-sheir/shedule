import { useEffect, useId, useMemo, useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { split, turn, type Fold, type Layer, type Point } from './fold'
import { paperAt, type Project } from './projects'

function Details({ id }: { id: Project['id'] }) {
  if (id === 'puppy')
    return (
      <g fill="#48312a">
        {[-1, 1].map((side) => (
          <g key={side} transform={'scale(' + side + ' 1)'}>
            <ellipse cx="24" cy="35" rx="4.6" ry="5.4" />
            <circle cx="25" cy="33.5" r="1.6" fill="#fff8e0" />
            <ellipse cx="32" cy="47" rx="7" ry="3.6" fill="#f38a60" />
          </g>
        ))}
        <path d="M-8 56 Q0 51 8 56 Q8 61 0 64 Q-8 61 -8 56" />
        <path
          d="M-11 67 Q-5 73 0 64 Q5 73 11 67"
          stroke="#48312a"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    )
  if (id === 'flower')
    return (
      <g fill="#70b176">
        <path
          d="M0 -1 Q-6 32 1 80"
          fill="none"
          stroke="#458e62"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M0 66 Q-48 57 -54 18 Q-15 26 0 66 M-2 46 Q12 8 48 7 Q40 37 -2 46" />
        <path d="M-41 32 L-7 60 M5 40 L34 18" stroke="#488858" strokeWidth="2.5" />
      </g>
    )
  if (id === 'house')
    return (
      <g stroke="#315f58" strokeWidth="2.8" strokeLinejoin="round" fill="#fff5c6">
        <path d="M-13 44 V19 Q0 3 13 19 V44Z" fill="#fca160" />
        <circle cx="6" cy="31" r="1.5" fill="#315f58" />
        {[-40, 40].map((x) => (
          <g key={x} transform={'translate(' + x + ' 21)'}>
            <rect x="-11" y="-11" width="22" height="22" rx="2" />
            <path d="M0 -11 V11 M-11 0 H11" />
          </g>
        ))}
      </g>
    )
  return null
}

function view(layers: Layer[], stem: boolean) {
  const points = layers.flatMap((layer) => layer.points)
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  if (stem) ys.push(85)
  const left = Math.min(...xs),
    top = Math.min(...ys)
  return [left - 17, top - 17, Math.max(...xs) - left + 34, Math.max(...ys) - top + 34].join(' ')
}

function Arrow({ fold }: { fold: Fold }) {
  const {
    from: [x, y],
    to: [tx, ty],
    behind,
  } = fold
  const dx = tx - x,
    dy = ty - y,
    len = Math.hypot(dx, dy)
  const bend = Math.min(len * 0.38, 37)
  return (
    <g transform={`translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}>
      <circle r="4.2" fill="#204d48" stroke="white" strokeWidth="1.8" />
      <path
        d={`M3 0 Q${len / 2} ${-bend} ${len - 3} 0`}
        stroke="#204d48"
        strokeLinecap="round"
        strokeWidth="2.6"
        fill="none"
        strokeDasharray={behind ? '3 4' : undefined}
      />
      <path
        d="M-11 -5 L0 0 L-11 5 L-8 0Z"
        transform={`translate(${len} 0) rotate(${(Math.atan2(2 * bend, len) * 180) / Math.PI})`}
        fill="#204d48"
      />
    </g>
  )
}

function Sheet({
  project,
  paper,
  box,
  fold,
  crease,
  marks = [],
  finished = false,
}: {
  project: Project
  paper: Layer[]
  box: string
  fold?: Fold
  crease?: Point[]
  marks?: Point[][]
  finished?: boolean
}) {
  const id = useId()
  return (
    <svg className="fold-paper" viewBox={box} aria-hidden>
      <defs>
        <linearGradient id={id + 'light'} x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="white" stopOpacity=".27" />
          <stop offset=".55" stopColor="white" stopOpacity=".02" />
          <stop offset="1" stopColor="#793b28" stopOpacity=".08" />
        </linearGradient>
      </defs>
      <g className="fold-layers">
        {paper.map(({ points, back }, i) => (
          <g key={i}>
            <polygon points={points.join(' ')} fill={project.colors[back ? 1 : 0]} />
            <polygon
              points={points.join(' ')}
              fill={'url(#' + id + 'light)'}
              stroke="#78351f"
              strokeOpacity=".22"
              strokeWidth=".75"
              strokeLinejoin="round"
            />
          </g>
        ))}
        {finished && <Details id={project.id} />}
      </g>
      {marks.map((mark, i) => (
        <polyline
          key={i}
          points={mark.join(' ')}
          fill="none"
          stroke="#704130"
          strokeOpacity=".35"
          strokeWidth="1.1"
        />
      ))}
      {crease && (
        <polyline
          points={crease.join(' ')}
          fill="none"
          stroke="#744936"
          strokeWidth="1.75"
          strokeDasharray="4 4"
        />
      )}
      {fold && <Arrow fold={fold} />}
      {fold?.pair && (
        <g transform="scale(-1 1)">
          <Arrow fold={fold} />
        </g>
      )}
    </svg>
  )
}

export function Sample({ project }: { project: Project }) {
  const paper = useMemo(() => paperAt(project, project.steps.length), [project])
  return (
    <Sheet project={project} paper={paper} finished box={view(paper, project.id === 'flower')} />
  )
}

export function Demonstration({ project, index }: { project: Project; index: number }) {
  const { fold } = project.steps[index]
  const { start, plane, marks } = useMemo(() => {
    const start = paperAt(project, index)
    const marks: Point[][] = []
    for (let i = index - 1; i >= 0 && project.steps[i].fold?.reopen; i--) {
      marks.push(split(start, project.steps[i].fold!).edge)
    }
    return { start, plane: fold ? split(start, fold) : null, marks }
  }, [project, index, fold])
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const begin = performance.now()
    const duration = fold?.reopen ? 2900 : 1550
    let frame: number
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - begin) / duration))
      setTime(t)
      if (t < 1) frame = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, fold])
  function toggle() {
    if (time > 0 || playing) {
      setPlaying(false)
      setTime(0)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTime(1)
    else setPlaying(true)
  }
  const t = fold?.reopen ? Math.min(1, time * 2.4, (1 - time) * 2.4) : time
  const progress = (1 - Math.cos(t * Math.PI)) / 2
  const paper = plane && progress > 0 ? turn(plane, progress, fold?.behind) : start
  const result = time === 1
  const label = !fold
    ? '作品示范'
    : result
      ? fold.reopen
        ? '展开后的折痕'
        : '折好后'
      : fold.behind
        ? '向背后折'
        : fold.reopen
          ? '对折再展开'
          : '向前折'
  return (
    <div className="fold-scene">
      <span className="fold-direction">{label}</span>
      <div
        className="fold-stage"
        role="img"
        aria-label={project.name + ' · ' + project.steps[index].title + ' · ' + label}
      >
        <Sheet
          project={project}
          paper={paper}
          box={view(start, !fold && project.id === 'flower')}
          finished={!fold}
          marks={result && fold?.reopen && plane ? [...marks, plane.edge] : time === 0 ? marks : []}
          fold={time === 0 ? fold : undefined}
          crease={time === 0 ? plane?.edge : undefined}
        />
      </div>
      {fold && (
        <Button className="fold-play" onClick={toggle}>
          {playing || result ? <RotateCcw /> : <Play />}
          {playing || result ? '回到折前' : '演示折法'}
        </Button>
      )}
    </div>
  )
}
