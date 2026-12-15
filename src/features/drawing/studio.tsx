import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Mic, Send, Square, Volume2 } from 'lucide-react'
import { Button, Input } from '@/components/ui/controls'
import { Form } from '@/components/forms'
import { useDiary } from '@/lib/diary'
import { request } from '@/lib/cloud'
import { lessons, parseRequest, type Lesson } from './lessons'
import { Guide, Paper } from './paper'
import { useVoice } from './voice'
import './studio.css'

export default function Studio() {
  const {
    data: { ai },
  } = useDiary()
  const [book, setBook] = useState(lessons)
  const [lesson, setLesson] = useState(book[0])
  const [at, setAt] = useState(0)
  const [heard, setHeard] = useState('')
  const [prompt, setPrompt] = useState('')
  const [notice, setNotice] = useState('')
  const [candidate, setCandidate] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(0)
  const total = lesson.steps.length
  const done = at === total
  const say = done ? '画好啦！看一看自己的作品，还想添点什么？' : lesson.steps[at].say
  const voice = useVoice((text) => {
    setHeard(text)
    return command(text)
  })

  function dismiss() {
    pending.current++
    setBusy(false)
    setNotice('')
    setCandidate('')
  }
  function show(animal: Lesson) {
    setLesson(animal)
    setAt(0)
    return '我们来画' + animal.animal + '。' + animal.steps[0].say
  }
  function command(text: string) {
    dismiss()
    setPrompt('')
    const intent = parseRequest(text)
    switch (intent.action) {
      case 'stop':
        return null
      case 'draw': {
        const found = book.find((item) => item.animal === intent.animal)
        if (found) return show(found)
        if (ai?.text && /^[\p{Script=Han}]{1,10}$/u.test(intent.animal)) {
          setCandidate(intent.animal)
          return '还没有这张线稿。请大人确认动物的名字，也可以选择下面的小动物。'
        }
        const hint = '试试说“画一只火烈鸟”，或者点选下面的小动物。'
        setNotice(hint)
        return hint
      }
      case 'repeat':
        return say
      case 'first':
        return show(lesson)
      default: {
        const next =
          intent.action === 'show'
            ? total
            : Math.max(0, Math.min(total, at + (intent.action === 'next' ? 1 : -1)))
        setAt(next)
        return next === total
          ? '画好啦！可以保存作品了。'
          : '第' + (next + 1) + '步。' + lesson.steps[next].say
      }
    }
  }
  function run(text: string, read = false) {
    const answer = command(text)
    if (answer && (read || voice.listening)) voice.speak(answer)
    else voice.stop()
  }
  async function generate() {
    if (busy || !candidate) return
    voice.stop()
    const id = ++pending.current
    setBusy(true)
    setNotice('')
    try {
      const next: Lesson = await request('ai/drawing', 'POST', { animal: candidate })
      if (pending.current !== id) return
      setBook((items) => [...items, next])
      show(next)
      setCandidate('')
    } catch (error) {
      if (pending.current === id)
        setNotice(error instanceof Error ? error.message : '暂时没有生成成功。')
    } finally {
      if (pending.current === id) setBusy(false)
    }
  }
  return (
    <div className="page art-studio">
      <div className="draw-heading">
        <h1>动物简笔画</h1>
        <span>跟着小芽，一笔一笔学画画</span>
      </div>
      <section className="draw-request" aria-label="选择动物">
        <Form submit={() => run(prompt, true)}>
          <Button
            className="draw-mic"
            aria-pressed={voice.listening}
            onClick={() => {
              if (voice.listening) return voice.stop()
              setHeard('')
              setNotice('')
              voice.listen()
            }}
          >
            {voice.listening ? <Square /> : <Mic />}
            {voice.listening ? '结束对话' : '语音对话'}
          </Button>
          <div className="draw-input">
            <Input
              aria-label="想画什么"
              placeholder="想画什么？比如火烈鸟"
              maxLength={50}
              value={prompt}
              onChange={(event) => {
                voice.stop()
                setPrompt(event.target.value)
                dismiss()
              }}
            />
            <Button type="submit" aria-label="发送" disabled={!prompt.trim()}>
              <Send />
            </Button>
          </div>
        </Form>
        <div className="draw-status" role="status">
          {voice.listening && heard && <span>听到“{heard}” · </span>}
          {voice.error ||
            notice ||
            (voice.listening
              ? voice.speaking
                ? '小芽正在讲解，讲完继续听你说。'
                : '正在听，试试说“画一只小猫”“下一步”或“再说一遍”。'
              : '试试说“生成一个火烈鸟”“下一步”。浏览器可能使用在线语音服务。')}
        </div>
        {candidate && (
          <div className="draw-confirm">
            <span>仅将「{candidate}」发送给 DeepSeek 生成画法，可能产生费用。</span>
            <Button variant="soft" onClick={generate} disabled={busy}>
              {busy ? '正在设计…' : '确认生成'}
            </Button>
            <Button onClick={dismiss}>取消</Button>
          </div>
        )}
        <div className="draw-choices">
          {book.map((item) => (
            <Button
              key={item.animal}
              aria-pressed={item === lesson}
              onClick={() => run(item.animal)}
            >
              <Guide lesson={item} />
              <span>{item.animal}</span>
            </Button>
          ))}
        </div>
      </section>
      <div className="draw-work">
        <Paper lesson={lesson} at={at} />
        <section className="draw-teacher" aria-label="分步教学">
          <div className="draw-example">
            <Guide lesson={lesson} />
          </div>
          <div className="draw-instruction">
            <div className="draw-title">
              <h2>{lesson.animal}</h2>
              <Button
                className="draw-read"
                onClick={() => (voice.speaking ? voice.stop() : voice.speak(say))}
              >
                {voice.speaking ? <Square /> : <Volume2 />}
                {voice.speaking ? '停止朗读' : '听讲解'}
              </Button>
            </div>
            <div className="draw-progress">
              {lesson.steps.map((_, i) => (
                <Button
                  key={i}
                  aria-label={'第' + (i + 1) + '步'}
                  aria-current={i === at ? 'step' : undefined}
                  className={i < at ? 'past' : ''}
                  onClick={() => {
                    voice.stop()
                    setAt(i)
                  }}
                >
                  {i < at ? <Check /> : i + 1}
                </Button>
              ))}
            </div>
            <p aria-live="polite">{say}</p>
          </div>
          <div className="draw-turns">
            <Button variant="secondary" disabled={!at} onClick={() => run('上一步')}>
              <ArrowLeft />
              上一步
            </Button>
            <Button variant="primary" onClick={() => run(done ? '第一步' : '下一步')}>
              {done ? '再学一次' : at === total - 1 ? '完成' : '下一步'}
              <ArrowRight />
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
