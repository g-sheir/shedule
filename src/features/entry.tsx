import { DatePicker } from '@/components/ui/date-picker'
import { useState, useRef, type ChangeEvent } from 'react'
import { Camera, Check, Leaf, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useDiary } from '@/lib/diary'
import { categories, labels, type Entry, type Kind, type Photo } from '@/lib/model'
import { cn, today, week, weekday, longDay } from '@/lib/utils'
import { WritingHelp } from './journal-assistant'
import { resize } from '@/lib/cloud'
import { Button, Choices, TextArea, TextField, Select, Input } from '@/components/ui/controls'
import { Actions, Form, DeleteButton } from '@/components/forms'

export function Picture({
  value,
  style = 'thumbnail',
  count = 1,
}: {
  value: Photo
  style?: string
  count?: number
}) {
  if (typeof value === 'string' && style === 'fullpic')
    return <img className="fullpic" src={value} alt="记录照片" loading="lazy" />
  return (
    <span
      role="img"
      aria-label="记录照片"
      className={cn('photo', style, typeof value === 'number' && 'sample s' + value)}
      style={typeof value === 'string' ? { backgroundImage: 'url(' + value + ')' } : undefined}
    >
      {count > 1 && <b>{count} 张</b>}
    </span>
  )
}
export function Tag({ entry: x }: { entry: Entry }) {
  if (x.type === 'plan')
    return <span className={cn('tag', !x.done && 'warm')}>{x.done ? '已完成' : '待完成'}</span>
  return (
    <span className="tag">
      {x.type === 'growth' ? (
        <>
          <Leaf />
          {x.tag}
        </>
      ) : (
        <>
          <MapPin />
          周末打卡
        </>
      )}
    </span>
  )
}
export const measure = (x: Entry) =>
  [x.height && '身高 ' + x.height + ' cm', x.weight && '体重 ' + x.weight + ' kg']
    .filter(Boolean)
    .join('　')
export function useEntry() {
  const { open, save } = useDiary()
  return {
    add: (kind: Kind) => open('记一笔', <EntryEditor kind={kind} />),
    show: (entry: Entry) => open(labels[entry.type], <EntryDetails entry={entry} />),
    toggle: (entry: Entry) =>
      save(
        'entries/' + entry.id,
        { ...entry, done: !entry.done },
        entry.done ? '已取消完成' : '又完成了一项家庭计划！',
      ),
  }
}
function EntryDetails({ entry: x }: { entry: Entry }) {
  const { open } = useDiary()
  const { toggle } = useEntry()
  return (
    <>
      <div className={cn(x.type, 'itemInfo')}>
        <Tag entry={x} />
        <span className="meta">
          {longDay(x.date)}　{weekday(x.date)}
        </span>
      </div>
      <h3>{x.title}</h3>
      {x.place && (
        <div className="meta">
          <MapPin />
          {x.place}
        </div>
      )}
      {measure(x) && <aside>{measure(x)}</aside>}
      <p className="bodyText">{x.body}</p>
      {x.photos.map((v, i) => (
        <Picture key={i} value={v} style="fullpic" />
      ))}
      <div className="actions">
        <DeleteButton
          title={'删除' + labels[x.type]}
          description={'确定删除「' + x.title + '」吗？删除后无法撤销。'}
          path={'entries/' + x.id}
          rev={x.rev}
        >
          <Trash2 />
          删除
        </DeleteButton>
        <Button
          variant="secondary"
          onClick={() => open('编辑' + labels[x.type], <EntryEditor kind={x.type} entry={x} />)}
        >
          <Pencil />
          编辑
        </Button>
        {x.type === 'plan' && (
          <Button variant="primary" onClick={() => toggle(x)}>
            <Check />
            {x.done ? '取消完成' : '标记完成'}
          </Button>
        )}
      </div>
    </>
  )
}
function EntryEditor({ kind, entry }: { kind: Kind; entry?: Entry }) {
  const { save, start, page, go, setStart, error, data } = useDiary()
  const [title, setTitle] = useState(entry?.title ?? '')
  const [body, setBody] = useState(entry?.body ?? '')
  const [type, setType] = useState(kind),
    [tag, setTag] = useState(entry?.tag || categories[0])
  const [photos, setPhotos] = useState(entry?.photos ?? [])
  const [date, setDate] = useState(
    entry?.date ??
      (kind === 'plan' && page === 'plan' && start !== week(today()) ? start : today()),
  )
  const measuring = type === 'growth' && tag === '身高体重'
  const plan = type === 'plan',
    out = type === 'outing'
  return (
    <Form
      submit={(fields) => {
        if (!fields.title.trim() || (out && !fields.place.trim()))
          return error('请填写完整内容，不能只输入空格。')
        if (fields.tag === '身高体重' && !fields.height && !fields.weight)
          return error('请填写身高或体重。')
        const id = entry?.id ?? crypto.randomUUID()
        return save(
          'entries/' + id,
          {
            ...fields,
            id,
            type,
            rev: entry?.rev,
            done: plan && !!entry?.done,
            photos: plan ? [] : photos,
          },
          entry ? '修改已保存' : '已保存' + labels[type],
          () => {
            if (plan) {
              if ((page !== 'home' || week(date) !== week(today())) && page !== 'plan') go('plan')
              setStart(week(date))
            } else if (page !== 'home' && page !== 'history' && type !== page) go(type)
          },
        )
      }}
    >
      {!entry && (
        <Choices
          options={labels}
          value={type}
          group="type"
          onSelect={(next) => {
            if (next !== 'plan' && date > today()) setDate(today())
            setType(next)
          }}
        />
      )}
      <TextField
        label={plan ? '计划内容' : out ? '活动名称' : '标题'}
        name="title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={60}
        required
        placeholder={plan ? '例如，全家一起做早餐' : out ? '例如，湖边野餐' : '今天发生了什么？'}
      />
      <div hidden={!out}>
        <TextField
          label="打卡地点"
          name="place"
          defaultValue={entry?.place}
          disabled={!out}
          required={out}
          maxLength={60}
          placeholder="公园、博物馆或游乐场…"
        />
      </div>
      <div className={type === 'growth' ? 'row' : ''}>
        <DatePicker
          label={plan ? '计划日期' : out ? '出游日期' : '记录日期'}
          name="date"
          max={plan ? undefined : today()}
          value={date}
          onChange={setDate}
          required
        />
        {type === 'growth' && (
          <Select
            label="记录分类"
            options={categories.map((value) => ({ value, label: value }))}
            name="tag"
            value={tag}
            onChange={setTag}
          />
        )}
      </div>
      <div className="row" hidden={!measuring}>
        <TextField
          label="身高（cm）"
          name="height"
          disabled={!measuring}
          type="number"
          inputMode="decimal"
          step=".1"
          min={1}
          max={260}
          defaultValue={entry?.height}
        />
        <TextField
          label="体重（kg）"
          name="weight"
          disabled={!measuring}
          type="number"
          inputMode="decimal"
          step=".1"
          min=".1"
          max={300}
          defaultValue={entry?.weight}
        />
      </div>
      <TextArea
        name="body"
        label={(plan ? '计划备注' : '记录详情') + '（选填）'}
        placeholder={plan ? '有什么需要提前准备的？' : '写下值得记住的小细节…'}
        maxLength={4000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {!plan && <Photos photos={photos} update={setPhotos} />}
      {data.ai?.text && !measuring && (
        <WritingHelp
          key={type}
          plan={plan}
          body={body}
          title={title}
          photos={photos}
          apply={(result) => {
            if (result.title) setTitle(result.title)
            setBody(result.text)
          }}
        />
      )}
      <Actions label={plan ? '保存计划' : out ? '保存打卡' : '保存记录'} />
    </Form>
  )
}
export function Photos({ photos, update }: { photos: Photo[]; update: (photos: Photo[]) => void }) {
  const album = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null)
  const { run } = useDiary()
  function choose(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    void run(async () => {
      if (photos.length + files.length > 6) throw Error('每条记录最多可以添加 6 张照片。')
      const next = [...photos]
      try {
        for (const file of files) next.push(await resize(file))
      } catch {
        throw Error('照片读取失败，请试试 JPG 或 PNG 文件。')
      }
      update(next)
    })
  }
  return (
    <div className="field">
      照片（最多 6 张）
      <div className="uploads">
        {photos.map((v, i) => (
          <div key={i} className="relative">
            <Picture value={v} style="uploadPic" />
            <Button
              size="icon"
              aria-label={'移除第' + (i + 1) + '张'}
              onClick={() => update(photos.filter((_, n) => n !== i))}
            >
              <X />
            </Button>
          </div>
        ))}
        {photos.length < 6 && (
          <>
            <Button className="upload" aria-label="选择照片" onClick={() => album.current?.click()}>
              <Plus />
              相册
            </Button>
            <Button className="upload camera" onClick={() => camera.current?.click()}>
              <Camera />
              拍照
            </Button>
          </>
        )}
      </div>
      <Input
        type="file"
        hidden
        id="photos"
        ref={album}
        accept="image/*"
        multiple
        onChange={choose}
      />
      <Input
        type="file"
        hidden
        id="camera"
        ref={camera}
        accept="image/*"
        capture="environment"
        onChange={choose}
      />
    </div>
  )
}
