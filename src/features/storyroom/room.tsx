import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Dialog } from '@base-ui/react/dialog'
import {
  ArrowLeft,
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Hand,
  Image,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { bookmarkKey, chapters, loadBookmark, title } from './story'
import { useReadAlong } from './use-read-along'
import { PaperView } from './paper-view'

const Theatre = lazy(() => import('./theatre'))
class RenderBoundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function ReadCard({ index, go }: { index: number; go: (n: number) => void }) {
  const chapter = chapters[index]
  const { active, read, error } = useReadAlong(chapter.lines)
  const last = index === chapters.length - 1
  return (
    <div className="story-dock">
      <ScrollArea className="story-card" viewportClassName="story-card-scroll" label="故事正文">
        <div className="story-meta">
          <span>
            {index + 1} / {chapters.length}
          </span>
          <h2>{chapter.title}</h2>
        </div>
        <div className="story-lines">
          {chapter.lines.map((text, i) => (
            <Button
              key={i}
              aria-label={'点读：' + text}
              className={active === i ? 'is-speaking' : ''}
              onClick={() => read(i)}
            >
              {text}
            </Button>
          ))}
        </div>
        {error && <p role="status">当前设备无法朗读，请检查中文语音设置。可以继续自己读。</p>}
      </ScrollArea>
      <div className="story-controls">
        <Button
          aria-label="上一页"
          className="story-round"
          disabled={!index}
          onClick={() => go(index - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button className="story-action" onClick={() => read()}>
          {active === null ? (
            <>
              <Volume2 />
              读给我听
            </>
          ) : (
            <>
              <Square />
              停止朗读
            </>
          )}
        </Button>
        <Button
          className="story-round"
          aria-label={last ? '读完了' : '下一页'}
          onClick={() => go(index + 1)}
        >
          {last ? <CircleCheck /> : <ChevronRight />}
        </Button>
      </div>
    </div>
  )
}

function needsPaperMode() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return true
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return false
  } catch {
    return true
  }
}

export default function Room() {
  const [saved, setSaved] = useState(loadBookmark)
  const [page, setPage] = useState<number | null>(null)
  const [reaction, setReaction] = useState(0)
  const [flat, setFlat] = useState(false)
  const [failed, setFailed] = useState(needsPaperMode)
  const reduced = !!useReducedMotion()
  const swiped = useRef(false)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const shelf = page === null
  const finished = saved === chapters.length
  const start = finished ? 0 : saved
  function go(next: number | null) {
    if (next !== null) {
      if (next < 0 || next > chapters.length) return
      setSaved(next)
      try {
        localStorage.setItem(bookmarkKey, String(next))
      } catch {
        /* session only */
      }
    }
    setReaction(0)
    setPage(next === chapters.length ? null : next)
  }
  const scene = {
    page,
    reduced,
    reaction,
    interact: () => (shelf ? go(start) : setReaction((n) => n + 1)),
  }
  const paper = flat || failed
  const night = !shelf && chapters[page].scene === 'bedtime'
  const handleKeys = useEffectEvent((event: KeyboardEvent) => {
    if (shelf || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      if (!event.repeat) go(page + (event.key === 'ArrowRight' ? 1 : -1))
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => handleKeys(event)
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [])
  return (
    <div className="star-layout" data-shelf={shelf}>
      <div className="story-bar">
        {shelf ? (
          <Dialog.Close render={<Button className="story-tool" />}>
            <ArrowLeft />
            绘本馆
          </Dialog.Close>
        ) : (
          <Button className="story-tool" onClick={() => go(null)}>
            <ArrowLeft />
            书架
          </Button>
        )}
        <div className="story-heading">
          <Sparkles />
          {shelf ? '小芽故事馆' : title}
        </div>
        <Button
          className="story-tool"
          disabled={failed}
          aria-label={failed ? '平面版' : paper ? '切换立体模式' : '切换平面模式'}
          onClick={() => setFlat(!flat)}
        >
          {paper ? (
            <>
              <Box /> {failed ? '平面版' : '立体'}
            </>
          ) : (
            <>
              <Image />
              平面
            </>
          )}
        </Button>
      </div>
      <div
        className="story-stage"
        role="group"
        aria-label={shelf ? title : chapters[page].description}
        data-scene={shelf ? 'shelf' : chapters[page].scene}
        onPointerDown={(e) => {
          swiped.current = false
          pointer.current = { x: e.clientX, y: e.clientY }
        }}
        onClickCapture={(e) => {
          if (swiped.current && e.detail) e.stopPropagation()
        }}
        onPointerCancel={() => {
          pointer.current = null
        }}
        onPointerUp={(e) => {
          const from = pointer.current
          pointer.current = null
          if (!from || shelf) return
          const dx = e.clientX - from.x,
            dy = e.clientY - from.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) {
            swiped.current = true
            go(page + (dx < 0 ? 1 : -1))
          }
        }}
      >
        {paper ? (
          <PaperView {...scene} />
        ) : (
          <RenderBoundary onFail={() => setFailed(true)}>
            <Suspense
              fallback={
                <div role="status" className="story-loading">
                  正在摆好小兔的书架…
                </div>
              }
            >
              <Theatre {...scene} onFail={() => setFailed(true)} />
            </Suspense>
          </RenderBoundary>
        )}
      </div>
      {shelf ? (
        <div className="story-intro">
          <p role="status">
            {finished
              ? '读完啦！小兔和星星谢谢你'
              : start
                ? '书签停在第 ' + (start + 1) + ' 页'
                : '互动绘本 · 共 5 页'}
          </p>
          <h2>{title}</h2>
          <div className="story-controls">
            <Button className="story-action" onClick={() => go(start)}>
              <BookOpen />
              {finished ? '再读一次' : start ? '继续阅读' : '打开绘本'}
            </Button>
            {start > 0 && (
              <Button className="story-round" aria-label="从头读" onClick={() => go(0)}>
                <RotateCcw />
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          <Button className="story-hint" onClick={scene.interact} aria-live="polite">
            {reaction ? <Sparkles /> : <Hand />}
            {night && reaction % 2 === 1
              ? '晚安，小兔 · 再点亮灯'
              : reaction && !night
                ? chapters[page].reply
                : chapters[page].hint}
          </Button>
          <ReadCard key={page} index={page} go={go} />
        </>
      )}
    </div>
  )
}
