import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Choices, CheckInput, TextArea } from '@/components/ui/controls'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useDiary } from '@/lib/diary'
import { request, resize } from '@/lib/cloud'
import type { Photo } from '@/lib/model'
import { shortDay, today, week } from '@/lib/utils'

type Result = { title?: string; text: string }

async function readPhoto(photo: string) {
  if (photo.startsWith('data:image/jpeg;base64,')) return photo
  if (!photo.startsWith('/api/photos/')) throw Error('请选择已上传的照片。')
  const res = await fetch(photo, { cache: 'no-store', redirect: 'error' })
  if (!res.ok) throw Error('读取照片失败，请刷新后重试。')
  return resize(await res.blob())
}

export function WritingHelp({
  plan,
  body,
  title,
  photos,
  apply,
}: {
  plan: boolean
  body: string
  title: string
  photos: Photo[]
  apply: (result: Result) => void
}) {
  const { run, busy, error } = useDiary()
  const [open, setOpen] = useState(false)
  const [idea, setIdea] = useState('')
  const [photo, setPhoto] = useState<string>()
  const [result, setResult] = useState<Result & { append: boolean }>()
  const selected = !plan && photo && photos.includes(photo) ? photo : undefined
  const trigger = plan ? 'AI 计划建议' : 'AI 写作助手'
  const prompt = plan ? idea.trim() : body.trim()
  const choices = photos.filter((v): v is string => typeof v === 'string')
  function generate() {
    void run(async () => {
      const suggestion = await request(
        'ai/suggest',
        'POST',
        selected
          ? { kind: 'photo', image: await readPhoto(selected) }
          : { kind: plan ? 'plan' : 'polish', body: prompt },
      )
      setResult({ ...suggestion, append: !!selected })
    })
  }
  function hide() {
    setResult(undefined)
    setOpen(false)
    setPhoto(undefined)
    error('')
  }
  if (!open)
    return (
      <Button
        className="mt-2 min-h-9"
        variant="link"
        onClick={() => {
          setIdea([title, body].filter(Boolean).join('。').slice(0, 500))
          setOpen(true)
        }}
      >
        <Sparkles aria-hidden className="size-4" />
        {trigger}
      </Button>
    )
  return (
    <aside className="wrap-anywhere">
      <div className="line">
        <strong className="flex gap-1 text-brand">
          <Sparkles aria-hidden className="size-4" />
          {trigger}
        </strong>
        <Button variant="link" onClick={hide}>
          收起
        </Button>
      </div>
      {result ? (
        <>
          <ScrollArea
            className="mt-2 max-h-48"
            label="AI 建议"
            contentClassName="pr-3 whitespace-pre-wrap"
          >
            {result.title && <strong className="block">{result.title}</strong>}
            {result.text}
          </ScrollArea>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResult(undefined)}>
              放弃建议
            </Button>
            <Button
              variant="soft"
              onClick={() => {
                const text = result.append && body ? body + '\n' + result.text : result.text
                if (text.length > 4000) return error('追加后正文将超过 4000 字，请先缩短原文。')
                apply({ ...result, text })
                hide()
              }}
            >
              {plan ? '填入计划' : result.append ? '追加到正文' : '替换正文'}
            </Button>
          </div>
        </>
      ) : (
        <>
          {plan ? (
            <TextArea
              label="活动想法"
              value={idea}
              maxLength={500}
              placeholder="例如，周六下雨，想在家玩半小时的亲子游戏"
              onChange={(e) => setIdea(e.target.value)}
            />
          ) : (
            choices.length > 0 && (
              <>
                <p className="my-2">选择一张照片配文，或直接润色正文。</p>
                <div className="flex flex-wrap gap-2">
                  {choices.map((src, i) => (
                    <Button
                      key={i}
                      aria-label={'用第' + (i + 1) + '张照片配文'}
                      aria-pressed={src === selected}
                      className="size-14 rounded-lg bg-cover bg-center aria-pressed:ring-2 aria-pressed:ring-brand aria-pressed:ring-offset-2"
                      style={{ backgroundImage: 'url(' + src + ')' }}
                      onClick={() => setPhoto(selected === src ? undefined : src)}
                    />
                  ))}
                </div>
              </>
            )
          )}
          <p className="my-2 text-sm">
            {selected
              ? '仅发送所选照片。请确认有权分享，并避开敏感信息。'
              : plan
                ? '仅发送上方的活动想法。'
                : '仅发送记录详情，请先填写正文。'}
            由 DeepSeek 处理，可能产生费用。结果须确认后才会填入。
          </p>
          <Button variant="soft" disabled={busy || (!prompt && !selected)} onClick={generate}>
            {busy
              ? '正在生成…'
              : plan
                ? '生成活动建议'
                : selected
                  ? '发送照片并配文'
                  : '发送正文并润色'}
          </Button>
        </>
      )}
    </aside>
  )
}

export function GrowthSummary() {
  const { data, run, busy, error } = useDiary()
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [skip, setSkip] = useState<string[]>([])
  const [summary, setSummary] = useState('')
  const end = today()
  const start = period === 'week' ? week(end) : end.slice(0, 8) + '01'
  const items = data.items
    .filter((x) => x.type === 'growth' && x.tag !== '身高体重' && x.date >= start && x.date <= end)
    .slice(0, 20)
  const records = items
    .filter((x) => !skip.includes(x.id))
    .map((x) => ({ title: x.title, body: x.body.slice(0, 300) }))
  return (
    <>
      <Choices
        group="period"
        value={period}
        options={{ week: '本周', month: '本月' }}
        onSelect={(next) => {
          setPeriod(next)
          setSkip([])
          setSummary('')
          error('')
        }}
      />
      <p className="sub">
        {shortDay(start)} 至 {shortDay(end)} · 已选 {records.length} 条记录
      </p>
      {summary ? (
        <>
          <p className="bodyText whitespace-pre-wrap">{summary}</p>
          <div className="actions">
            <Button variant="secondary" onClick={() => setSummary('')}>
              重新选择
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(summary)
                  toast.success('小结已复制')
                } catch {
                  error('浏览器未允许复制，请选择文字手动复制。')
                }
              }}
            >
              复制小结
            </Button>
          </div>
        </>
      ) : items.length ? (
        <>
          <ScrollArea className="mt-2 max-h-60" label="选择成长记录">
            {items.map((x) => (
              <label key={x.id} className="flex cursor-pointer gap-2 py-2 pr-3 text-sm">
                <CheckInput
                  checked={!skip.includes(x.id)}
                  onChange={() =>
                    setSkip((prev) =>
                      prev.includes(x.id) ? prev.filter((id) => id !== x.id) : [...prev, x.id],
                    )
                  }
                />
                <span className="min-w-0 wrap-anywhere">
                  <strong>{x.title}</strong>　{shortDay(x.date)}
                  <span className="block text-[#647567]">{x.body.slice(0, 300)}</span>
                </span>
              </label>
            ))}
          </ScrollArea>
          <aside>
            只把勾选的标题和前 300 字正文发送给 DeepSeek，可能产生费用。最多展示最近 20
            条成长记录，已排除身高体重。小结不会自动保存。
          </aside>
          <div className="actions">
            <Button
              variant="primary"
              disabled={!records.length || busy}
              onClick={() =>
                run(async () => {
                  const result = await request('ai/suggest', 'POST', {
                    kind: 'summary',
                    period,
                    records,
                  })
                  setSummary(result.text)
                })
              }
            >
              {busy ? '正在整理…' : '生成' + (period === 'week' ? '周报' : '月报')}
            </Button>
          </div>
        </>
      ) : (
        <p className="note mt-4">这个时间段还没有可用的成长记录。</p>
      )}
    </>
  )
}
