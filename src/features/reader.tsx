import { useEffect, useRef, useState } from 'react'
import { useReader, type Illustrated, type ReaderProps } from './use-reader'
import { CalendarDays, Check, Pencil, Sparkles } from 'lucide-react'
import { m, LazyMotion, domAnimation, useReducedMotion } from 'motion/react'
import { Actions, Form } from '@/components/forms'
import { TextArea, Select, Button } from '@/components/ui/controls'
import { Art, names, poses, scenes, props } from '@/components/illustration'
import { useDiary } from '@/lib/diary'
import { Narration } from './narration'
import { Schedule } from './schedule'

function SceneConfirmation({ book, session, at }: ReaderProps) {
  const { save, busy } = useDiary()
  const { show } = useReader()
  return (
    <Form
      submit={() =>
        save<Illustrated>(
          'books/' + book.id,
          { illustrate: { index: at }, rev: book.rev },
          '本页配景已更新',
          (updated) => show(updated, session, at),
        )
      }
    >
      <aside>
        将把本页文字发送给 DeepSeek，可能产生费用。AI 会从内置素材中重新配景，保留原文和其他页。
      </aside>
      <div id="pagePreview">
        <Art story={book.story} index={at} />
      </div>
      <p className="bodyText">{book.story.pages[at].copy}</p>
      <div className="actions">
        <Button variant="secondary" data-act="close" onClick={() => show(book, session, at)}>
          返回阅读
        </Button>
        <Button variant="primary" type="submit" data-story="confirm-illustrate" disabled={busy}>
          <Sparkles aria-hidden />
          {busy ? '正在配景…' : '确认配景'}
        </Button>
      </div>
    </Form>
  )
}

export default function Reader({ book, session, at }: ReaderProps) {
  const {
    open,
    data: { ai },
  } = useDiary()
  const { toggle } = useReader()
  const [index, setIndex] = useState(at)
  const story = book.story,
    count = story.pages.length,
    last = index === count - 1
  const touch = useRef<{ clientX: number; clientY: number } | null>(null)
  const reader = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof Element &&
          e.target.closest(
            '[role="combobox"],[role="listbox"],[role="alertdialog"],textarea,input',
          ))
      )
        return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        setIndex((i) => Math.max(0, Math.min(count - 1, i + (e.key === 'ArrowLeft' ? -1 : 1))))
      }
    }
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  }, [count])
  useEffect(() => {
    reader.current?.closest('[data-slot="scroll-area-viewport"]')?.scrollTo(0, 0)
  }, [index])
  return (
    <div className="reader" ref={reader}>
      <div
        className="spread"
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? e.touches[0] : null
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          touch.current = null
          if (!start || e.touches.length || (window.visualViewport?.scale ?? 1) > 1) return
          const dx = e.changedTouches[0].clientX - start.clientX,
            dy = e.changedTouches[0].clientY - start.clientY
          if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy))
            setIndex(Math.max(0, Math.min(count - 1, index + (dx < 0 ? 1 : -1))))
        }}
      >
        <Art story={story} index={index} />
        <div className="storyWords">
          <div className="storyIndex flex-wrap gap-x-2">
            <span className="mr-auto">第 {index + 1} 页</span>
            {ai?.speech && <Narration book={book} index={index} />}
            {ai?.storyboard && (
              <Button
                data-story="illustrate"
                className="text-brand"
                onClick={() =>
                  open(
                    '为第 ' + (index + 1) + ' 页重新配景',
                    <SceneConfirmation book={book} session={session} at={index} />,
                  )
                }
              >
                <Sparkles aria-hidden />
                AI 重新配景
              </Button>
            )}
            <Button
              data-story="edit"
              onClick={() =>
                open(
                  '编辑第 ' + (index + 1) + ' 页',
                  <PageEditor book={book} session={session} at={index} />,
                )
              }
            >
              <Pencil />
              编辑本页
            </Button>
          </div>
          <LazyMotion features={domAnimation}>
            <m.p
              key={index}
              aria-live="polite"
              initial={reduced ? false : { opacity: 0.6, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {story.pages[index].copy}
            </m.p>
          </LazyMotion>
          {last && story.question && (
            <aside>
              <b>和孩子聊一聊</b>
              {story.question}
            </aside>
          )}
          {last &&
            (session && !session.done ? (
              <Button variant="soft" data-readcheck={session.id} onClick={() => toggle(session)}>
                <Check />
                标记本次已讲
              </Button>
            ) : (
              <Button
                variant="soft"
                data-story="arrange"
                onClick={() => open('安排共读', <Schedule bookId={book.id} />)}
              >
                <CalendarDays />
                安排共读
              </Button>
            ))}
        </div>
      </div>
      <div className="turns">
        <Button
          variant="secondary"
          data-turn="-1"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          上一页
        </Button>
        <Select
          id="folio"
          variant="page"
          label="跳转页码"
          value={index}
          onChange={setIndex}
          options={story.pages.map((_, i) => ({ value: i, label: i + 1 + ' / ' + count }))}
        />
        <Button variant="primary" data-turn="1" onClick={() => setIndex(last ? 0 : index + 1)}>
          {last ? '再读一遍' : '下一页'}
        </Button>
      </div>
    </div>
  )
}
function PageEditor({ book, session, at }: ReaderProps) {
  const { save } = useDiary(),
    { show } = useReader()
  const [page, setPage] = useState(book.story.pages[at])
  const story = { ...book.story, pages: book.story.pages.map((p, i) => (i === at ? page : p)) }
  const choice = (
    key: 'scene' | 'pose' | 'companion' | 'prop',
    label: string,
    options: string[],
  ) => (
    <Select
      label={label}
      options={options.map((label, value) => ({ value, label }))}
      name={key}
      value={page[key]}
      onChange={(value) => setPage({ ...page, [key]: value })}
    />
  )
  return (
    <Form
      submit={() =>
        save<Illustrated>('books/' + book.id, { ...book, story }, '本页已保存', (updated) =>
          show(updated, session, at),
        )
      }
    >
      <div id="pagePreview">
        <Art story={story} index={at} />
      </div>
      <TextArea
        label="本页文字"
        name="copy"
        required
        maxLength={300}
        value={page.copy}
        onChange={(e) => setPage({ ...page, copy: e.target.value })}
      />
      <div className="row">
        {choice('scene', '场景', scenes)}
        {choice('pose', '主角动作', poses)}
      </div>
      <div className="row">
        {choice('companion', '伙伴', ['无', ...poses.map((p) => names[story.friend] + ' · ' + p)])}
        {choice('prop', '道具', props)}
      </div>
      <Actions label="保存本页" back={() => show(book, session, at)} />
    </Form>
  )
}
