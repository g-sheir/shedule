import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Actor, Art, names, themes } from '@/components/illustration'
import { Actions, Form } from '@/components/forms'
import { TextField, TextArea, Select, Button, Choices, CheckInput } from '@/components/ui/controls'
import { useDiary } from '@/lib/diary'
import { useReader, type Illustrated } from './use-reader'

const modes = { compose: '按主题创作', custom: '用自己的故事', ai: 'AI 写故事' }
type Mode = keyof typeof modes

export function Creator() {
  const {
    data: { child, ai, items },
    setShelf,
    save,
    busy,
    error,
  } = useDiary()
  const { show } = useReader()
  const [mode, setMode] = useState<Mode>('compose')
  const [theme, setTheme] = useState<keyof typeof themes>('sleep')
  const [hero, setHero] = useState(0)
  const [prompt, setPrompt] = useState('')
  const [shortened, setShortened] = useState(false)
  const years = child.birth ? (Date.now() - Date.parse(child.birth)) / 31557600000 : 5
  // Keep family details and privately written drafts out of AI requests.
  const [drafts, setDrafts] = useState({
    compose: {
      name: child.rev ? child.name : '',
      age: years < 4 ? 'little' : years < 7 ? 'middle' : 'older',
      message: '',
    },
    custom: { name: '', age: 'middle', message: '' },
    ai: { name: '', age: 'middle', message: '' },
  })
  const draft = drafts[mode]
  function change(field: keyof typeof draft, value: string) {
    setDrafts((previous) => ({ ...previous, [mode]: { ...previous[mode], [field]: value } }))
  }
  const custom = mode === 'custom'
  const preview = custom ? { scene: 1, prop: 0 } : themes[theme]
  const writing = mode === 'ai'
  const unavailable = writing && !ai?.text
  const sources =
    writing && !unavailable
      ? items.filter((item) => item.type !== 'plan' && item.tag !== '身高体重').slice(0, 10)
      : []
  function addSource(id: string) {
    const entry = sources.find((item) => item.id === id)
    if (!entry) return
    const content = [entry.title, entry.body].filter(Boolean).join('。')
    const combined = prompt ? prompt + '\n' + content : content
    setShortened(combined.length > 500)
    setPrompt(combined.slice(0, 500).replace(/[\uD800-\uDBFF]$/, ''))
  }
  const chooseMode = (next: Mode) => {
    error('')
    setMode(next)
  }
  const nickname = (
    <TextField
      label={writing ? '主角昵称（选填）' : '主角名字（选填）'}
      name="name"
      value={draft.name}
      onChange={(e) => change('name', e.target.value)}
      maxLength={12}
      placeholder="如团团、小满"
    />
  )
  return (
    <Form
      submit={({ title, source, name, age, message }) => {
        if (unavailable) return
        if (writing && !prompt.trim()) return error('请写下一点故事灵感。')
        const generate = custom
          ? { mode, title, source, message, hero }
          : writing
            ? { mode, hero, name, age, message, prompt: prompt.trim() }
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
      <Choices group="mode" className="modes" options={modes} value={mode} onSelect={chooseMode} />
      {unavailable && (
        <aside className="wrap-anywhere">
          <strong className="flex items-center gap-2 text-brand">
            <Sparkles aria-hidden className="size-4" />
            AI 写故事尚未启用
          </strong>
          <p className="mt-1">
            请在服务端配置 DEEPSEEK_API_KEY 并重启服务。你也可以选择主题或写下自己的故事。
          </p>
        </aside>
      )}
      <div className="studio" hidden={unavailable}>
        {writing ? (
          <>
            <aside className="mt-2 flex items-start gap-2">
              <Sparkles aria-hidden className="mt-0.5 size-4" />
              <span>
                生成时会将灵感、主角、昵称和年龄段发送给
                DeepSeek，可能产生费用。请先检查正文，再与孩子共读。
              </span>
            </aside>
            {sources.length > 0 && (
              <Select
                label="从记录取材"
                value=""
                disabled={prompt.length >= 499}
                options={[
                  { value: '', label: '添加记录到灵感（选填）', disabled: true },
                  ...sources.map((item) => ({ value: item.id, label: item.title })),
                ]}
                onChange={addSource}
              />
            )}
            <TextArea
              label="故事灵感"
              name="prompt"
              required={!unavailable}
              maxLength={500}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value)
                setShortened(false)
              }}
              placeholder={`例如，第一次离开家的${names[hero]}，想把月光装进口袋送给朋友。`}
            />
            <div className="mt-1 mb-3 flex items-start gap-3 text-xs text-[#607462]">
              <span aria-live="polite">
                {shortened && '记录较长，已截取部分内容。'}生成前请去掉真实姓名、住址等隐私信息。
              </span>
              <span className="ml-auto tabular-nums">{prompt.length}/500</span>
            </div>
          </>
        ) : (
          <div id="creationPreview">
            <Art
              story={{
                hero,
                friend: 0,
                question: '',
                pages: [
                  { scene: preview.scene, pose: 0, companion: 0, prop: preview.prop, copy: '' },
                ],
              }}
            />
          </div>
        )}
        <div className="heroChoice" role="radiogroup" aria-label="主角">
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
        {!custom && (
          <>
            <div className="row">
              {writing ? (
                nickname
              ) : (
                <Select
                  label="故事主题"
                  name="theme"
                  value={theme}
                  onChange={setTheme}
                  options={(Object.keys(themes) as (keyof typeof themes)[]).map((value) => ({
                    value,
                    label: themes[value].label,
                  }))}
                />
              )}
              <Select
                label="适读年龄"
                name="age"
                value={draft.age}
                onChange={(age) => change('age', age)}
                options={[
                  { value: 'little', label: '2–3 岁' },
                  { value: 'middle', label: '4–6 岁' },
                  { value: 'older', label: '7 岁以上' },
                ]}
              />
            </div>
            {!writing && nickname}
          </>
        )}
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
          value={draft.message}
          onChange={(e) => change('message', e.target.value)}
          maxLength={80}
          placeholder={custom ? '你最喜欢故事里的谁？' : '例如，晚安，我的小宝贝'}
        />
      </div>
      {unavailable ? (
        <div className="actions">
          <Button variant="primary" onClick={() => chooseMode('compose')}>
            使用内置主题
          </Button>
        </div>
      ) : (
        <Actions label={writing && busy ? '正在创作故事…' : '生成并阅读'} />
      )}
    </Form>
  )
}
