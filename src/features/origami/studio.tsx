import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Heart,
  Origami,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react'
import { Actions, Form } from '@/components/forms'
import { Button, TextArea } from '@/components/ui/controls'
import { DatePicker } from '@/components/ui/date-picker'
import { Photos, Picture, useEntry } from '@/features/entry'
import { useReadAlong } from '@/features/storyroom/use-read-along'
import { useDiary } from '@/lib/diary'
import type { Entry, Photo } from '@/lib/model'
import { longDay, today } from '@/lib/utils'
import { projects, type Project } from './projects'
import { Demonstration, Sample } from './paper'
import './studio.css'

// Keep a stable link to the craft even if its diary title is edited or restored from a backup.
const prefix = (project: Project) => 'origami-' + project.id + '-'

function CheckIn({ project, completed }: { project: Project; completed: (entry: Entry) => void }) {
  const { save } = useDiary()
  const [id] = useState(() => prefix(project) + crypto.randomUUID())
  const [date, setDate] = useState(today)
  const [photos, setPhotos] = useState<Photo[]>([])
  return (
    <Form
      submit={({ body }) =>
        save<Entry>(
          'entries/' + id,
          {
            type: 'growth',
            title: '亲子折纸 · ' + project.name,
            tag: '小小作品',
            date,
            body,
            photos,
          },
          '折纸打卡已保存',
          completed,
        )
      }
    >
      <div className="fold-receipt">
        <Sample project={project} />
        <div>
          <strong>{project.name}</strong>
          <p>保存到成长记录 · 小小作品</p>
        </div>
      </div>
      <DatePicker
        label="打卡日期"
        name="date"
        required
        value={date}
        max={today()}
        onChange={setDate}
      />
      <TextArea
        label="亲子小记（选填）"
        name="body"
        maxLength={4000}
        placeholder="哪一步是孩子自己折好的？一起说了什么？"
      />
      <Photos photos={photos} update={setPhotos} />
      <Actions label="保存打卡" />
    </Form>
  )
}

function Tutorial({
  project,
  record,
  index,
  setIndex,
  onSave,
}: {
  project: Project
  record?: Entry
  index: number
  setIndex: (next: number) => void
  onSave: (entry?: Entry) => void
}) {
  const { open } = useDiary()
  const { show } = useEntry()
  const step = project.steps[index]
  const lines = useMemo(() => [step.title, step.child], [step])
  const voice = useReadAlong(lines)
  const last = index === project.steps.length - 1
  function checkIn() {
    if (voice.active !== null) voice.read()
    open('折纸打卡', <CheckIn project={project} completed={onSave} />)
  }
  return (
    <section className="fold-tutorial" aria-label={project.name + '教程'}>
      <Demonstration key={index} project={project} index={index} />
      <div className="fold-instructions">
        <div className="fold-step">
          <span>
            第 {index + 1} 步 / 共 {project.steps.length} 步
          </span>
          <Button onClick={() => voice.read()}>
            {voice.active === null ? (
              <>
                <Volume2 />
                听讲解
              </>
            ) : (
              <>
                <Square />
                停止朗读
              </>
            )}
          </Button>
        </div>
        <div className="fold-track" aria-hidden>
          {project.steps.map((s, i) => (
            <span key={s.title} className={i <= index ? 'done' : ''} />
          ))}
        </div>
        <div aria-live="polite" className="fold-copy">
          <h2>{step.title}</h2>
          <p>{step.child}</p>
        </div>
        {voice.error && (
          <p className="note" role="status">
            这台设备暂时无法朗读，请跟着图示折。
          </p>
        )}
        <div className="fold-tip">
          <strong>
            <Heart />
            家长帮一把
          </strong>
          <p>{step.parent}</p>
        </div>
        {last && record && (
          <p className="fold-success" role="status">
            <BadgeCheck />
            已打卡 · {longDay(record.date)}
          </p>
        )}
        <div className="fold-buttons">
          {last && record ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  onSave()
                  setIndex(0)
                }}
              >
                <RotateCcw />
                再折一次
              </Button>
              <Button variant="primary" onClick={() => show(record)}>
                查看记录
                <ChevronRight />
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" disabled={!index} onClick={() => setIndex(index - 1)}>
                <ArrowLeft />
                上一步
              </Button>
              {last ? (
                <Button variant="primary" onClick={checkIn}>
                  <Check />
                  完成打卡
                </Button>
              ) : (
                <Button variant="primary" onClick={() => setIndex(index + 1)}>
                  下一步
                  <ArrowRight />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default function OrigamiStudio() {
  const {
    data: { items },
  } = useDiary()
  const { show } = useEntry()
  const [project, setProject] = useState(projects[0])
  const [steps, setSteps] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState<Record<string, string | undefined>>({})
  const [all, setAll] = useState(false)
  const history = items.filter((row) => row.type === 'growth' && row.id.startsWith('origami-'))
  const record = history.find((row) => row.id === saved[project.id])
  return (
    <div className="page folds">
      <div className="fold-heading">
        <h1>亲子折纸</h1>
        <span>
          <Origami />
          {history.length ? '一起折了 ' + history.length + ' 次' : '一张纸，亲子一起折'}
        </span>
      </div>
      <div className="fold-projects" role="group" aria-label="选择折纸作品">
        {projects.map((item) => (
          <Button key={item.id} aria-pressed={project === item} onClick={() => setProject(item)}>
            <Sample project={item} />
            <span>
              <strong>{item.name}</strong>
              <small>
                {item.steps.length} 步 · 约 {item.minutes} 分钟
              </small>
            </span>
            {history.some((row) => row.id.startsWith(prefix(item))) && (
              <BadgeCheck aria-label="已打卡" className="fold-badge" />
            )}
          </Button>
        ))}
      </div>
      <div className="fold-materials">
        <strong>准备好</strong>
        {project.material}
        <span>建议用 15 厘米见方的纸</span>
      </div>
      <Tutorial
        key={project.id}
        project={project}
        record={record}
        index={steps[project.id] ?? 0}
        setIndex={(next) => setSteps((previous) => ({ ...previous, [project.id]: next }))}
        onSave={(entry) => setSaved((previous) => ({ ...previous, [project.id]: entry?.id }))}
      />
      <section className="fold-history">
        <div className="line">
          <h2>折纸足迹</h2>
          {history.length > 3 && (
            <Button variant="link" onClick={() => setAll(!all)}>
              {all ? '收起' : '查看全部'}
            </Button>
          )}
        </div>
        {history.length === 0 && <p>折好后点「完成打卡」，可以拍张照片留在这里。</p>}
        {(all ? history : history.slice(0, 3)).map((row) => {
          const item = projects.find((item) => row.id.startsWith(prefix(item)))
          return (
            <Button key={row.id} className="fold-record" onClick={() => show(row)}>
              {row.photos.length ? (
                <Picture value={row.photos[0]} style="mini" />
              ) : item ? (
                <Sample project={item} />
              ) : (
                <Origami />
              )}
              <span>
                <strong>{row.title}</strong>
                <small>
                  {longDay(row.date)}
                  {row.body ? ' · ' + row.body : ''}
                </small>
              </span>
              <ChevronRight />
            </Button>
          )
        })}
      </section>
    </div>
  )
}
