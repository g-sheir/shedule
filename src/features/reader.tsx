import { useEffect, useRef, useState } from 'react'
import { useReader, type Illustrated, type ReaderProps } from './use-reader'
import { CalendarDays, Check, Pencil } from 'lucide-react'
import { m, LazyMotion, domAnimation, useReducedMotion } from 'motion/react'
import { Actions, Form } from '@/components/forms'
import { TextField, TextArea, Select, Button, Choices, CheckInput } from '@/components/ui/controls'
import { Actor, Art, names, themes, covers, poses, scenes, props } from '@/components/illustration'
import { useDiary } from '@/lib/diary'
import { Schedule } from './schedule'

export function Creator() {
  const {
    data: { child },
    setShelf,
    save,
  } = useDiary()
  const { show } = useReader()
  const [mode, setMode] = useState<'custom' | 'compose'>('compose')
  const [theme, setTheme] = useState<keyof typeof themes>('sleep')
  const [hero, setHero] = useState(0)
  const years = child.birth ? (Date.now() - Date.parse(child.birth)) / 31557600000 : 5
  const custom = mode === 'custom'
  return (
    <Form
      submit={({ title, source, name, age, message }) => {
        const generate = custom
          ? { mode, title, source, message, hero }
          : { mode, hero, name, theme, age, message }
        return save<Illustrated>(
          'books/' + crypto.randomUUID(),
          { generate },
          '绘本已生成',
          (book) => {
            setShelf('shelf')
            show(book)
          },
        )
      }}
    >
      <div className="studio">
        <Choices
          group="mode"
          className="modes"
          options={{ compose: '按主题创作', custom: '用自己的故事' }}
          value={mode}
          onSelect={setMode}
        />
        <div id="creationPreview">
          <Art
            story={{
              hero,
              friend: 0,
              question: '',
              pages: [
                { scene: custom ? 1 : covers[theme], pose: 0, companion: 0, prop: 0, copy: '' },
              ],
            }}
          />
        </div>
        <div className="heroChoice">
          {names.map((n, i) => (
            <label key={n}>
              <CheckInput
                name="hero"
                type="radio"
                value={i}
                checked={hero === i}
                onChange={() => setHero(i)}
              />
              <span>
                <Actor hero={i} pose={0} />
                {n}
              </span>
            </label>
          ))}
        </div>
        <div hidden={custom}>
          <div className="row">
            <Select
              label="故事主题"
              name="theme"
              value={theme}
              onChange={setTheme}
              options={(Object.keys(themes) as (keyof typeof themes)[]).map((value) => ({
                value,
                label: themes[value],
              }))}
            />
            <Select
              label="适读年龄"
              name="age"
              defaultValue={years < 4 ? 'little' : years < 7 ? 'middle' : 'older'}
              options={[
                { value: 'little', label: '2–3 岁' },
                { value: 'middle', label: '4–6 岁' },
                { value: 'older', label: '7 岁以上' },
              ]}
            />
          </div>
          <TextField
            label="主角名字（选填）"
            name="name"
            defaultValue={child.rev ? child.name : ''}
            maxLength={12}
            placeholder="如团团、小满"
          />
        </div>
        <div id="manuscript" hidden={!custom}>
          <TextField
            label="绘本书名"
            name="title"
            maxLength={80}
            required={custom}
            placeholder="给故事起个名字"
          />
          <TextArea
            label="故事正文"
            name="source"
            maxLength={2400}
            required={custom}
            placeholder="每段另起一页，长段落会自动拆分。最多 24 页。"
          />
        </div>
        <TextField
          label={custom ? '读完想问孩子的问题（选填）' : '最后想对孩子说的话（选填）'}
          name="message"
          maxLength={80}
          placeholder={custom ? '你最喜欢故事里的谁？' : '例如，晚安，我的小宝贝'}
        />
      </div>
      <Actions label="生成并阅读" />
    </Form>
  )
}
export default function Reader({ book, session, at }: ReaderProps) {
  const { open } = useDiary()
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
          e.target.closest('[role="combobox"],[role="listbox"],textarea,input'))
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
          <div className="storyIndex">
            <span>第 {index + 1} 页</span>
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
