import { useState } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import { Actions, Form, DeleteButton } from '@/components/forms'
import { Button, CheckInput, TextField, TextArea } from '@/components/ui/controls'
import { useDiary } from '@/lib/diary'
import { rotation } from '@/lib/rotation'
import { dateOf, shift, shortDay, today, weekday } from '@/lib/utils'
import type { Reading } from '@/lib/model'
import { useReader } from './use-reader'

const allDays = [1, 2, 3, 4, 5, 6, 0]
function check<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value]
}
export function Schedule({ bookId }: { bookId?: string }) {
  const {
    data: { books },
    save,
    error,
    setShelf,
  } = useDiary()
  const [ids, setIds] = useState([bookId ?? books[0]?.id].filter(Boolean))
  const [first, setFirst] = useState(today),
    [last, setLast] = useState(() => shift(today(), 6))
  const [days, setDays] = useState(allDays),
    [time, setTime] = useState('20:00')
  const slots = rotation({ first, last, time, days, books: ids })
  function move(newDate: string) {
    const duration = differenceInCalendarDays(dateOf(last), dateOf(first))
    if (newDate && duration >= 0 && duration <= 30) setLast(shift(newDate, duration))
    setFirst(newDate)
  }
  function preset(n: number) {
    if (n === 0) setLast(first)
    else if (last <= first) setLast(shift(first, 6))
    setDays(n < 2 ? allDays : n === 2 ? [1, 2, 3, 4, 5] : [6, 0])
  }
  return (
    <Form
      submit={() => {
        if (!slots.length) return error('请检查书目、日期范围和讲读日。')
        const sessions = slots.map((r) => ({ ...r, id: crypto.randomUUID() }))
        return save<{ readings: Reading[]; skipped: number }>(
          'readings',
          { sessions },
          (result) =>
            '已安排 ' +
            result.readings.length +
            ' 次共读' +
            (result.skipped ? '，跳过 ' + result.skipped + ' 次重复安排' : ''),
          () => setShelf('upcoming'),
        )
      }}
    >
      <fieldset className="choices">
        <legend>按勾选顺序轮流讲读</legend>
        <div className="bookChoices">
          {books.map((b) => (
            <label key={b.id}>
              <CheckInput
                checked={ids.includes(b.id)}
                value={b.id}
                onChange={() => setIds(check(ids, b.id))}
              />
              <span>{b.title}</span>
              <small>{ids.indexOf(b.id) + 1 || ''}</small>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="row">
        <TextField
          label="开始日期"
          name="first"
          type="date"
          required
          min="1900-01-01"
          value={first}
          onChange={(e) => move(e.target.value)}
        />
        <TextField
          label="结束日期"
          name="last"
          type="date"
          required
          min={first}
          max={shift(first, 30)}
          value={last}
          onChange={(e) => setLast(e.target.value)}
        />
      </div>
      <div className="field">
        <span>每周讲读日</span>
        <div className="weekdays">
          {allDays.map((n) => (
            <label key={n}>
              <CheckInput checked={days.includes(n)} onChange={() => setDays(check(days, n))} />
              <span>{'日一二三四五六'[n]}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="presets">
        {['仅一天', '每天', '工作日', '周末'].map((s, i) => (
          <Button key={s} data-preset={i} onClick={() => preset(i)}>
            {s}
          </Button>
        ))}
      </div>
      <TextField
        label="每天讲读时间"
        name="time"
        type="time"
        value={time}
        required
        onChange={(e) => setTime(e.target.value)}
      />
      <aside id="preview" aria-live="polite">
        {slots.length ? (
          <>
            <b>预计共读 {slots.length} 次</b>
            <div className="previewList">
              {slots.map((r) => (
                <div key={r.date}>
                  {shortDay(r.date)} {weekday(r.date)} · 《
                  {books.find((b) => b.id === r.bookId)?.title}》
                </div>
              ))}
            </div>
          </>
        ) : !ids.length ? (
          '请至少选择一本书'
        ) : !time ? (
          '请选择讲读时间'
        ) : !first || !last || last < first || last > shift(first, 30) ? (
          '请选择不超过 31 天的起止日期'
        ) : (
          '所选日期里没有讲读日'
        )}
      </aside>
      <Actions label="生成计划" />
    </Form>
  )
}
export function SessionEditor({ session: r }: { session: Reading }) {
  const { data, save } = useDiary()
  const { read } = useReader()
  const b = data.books.find((b) => b.id === r.bookId)
  if (!b) return <p>找不到这本绘本，请刷新。</p>
  const path = 'readings/' + r.id
  return (
    <Form submit={(f) => save(path, { ...r, ...f, done: !!f.done }, '共读记录已更新')}>
      <h3>《{b.title}》</h3>
      {b.story && (
        <Button variant="soft" onClick={() => read(b, r)}>
          在线阅读
        </Button>
      )}
      {b.note && <aside>{b.note}</aside>}
      <div className="row">
        <TextField
          label="讲读日期"
          type="date"
          name="date"
          required
          min="1900-01-01"
          defaultValue={r.date}
        />
        <TextField label="讲读时间" type="time" name="time" required defaultValue={r.time} />
      </div>
      <TextArea label="共读心得（选填）" name="note" maxLength={1000} defaultValue={r.note} />
      <label className="finishRead">
        <CheckInput name="done" defaultChecked={r.done} />
        已讲完这次故事
      </label>
      <Actions label="保存">
        <DeleteButton
          title="删除本次共读"
          path={path}
          rev={r.rev}
          description="只删除这一次讲读，保留书架上的绘本和其他记录。"
        >
          删除本次
        </DeleteButton>
      </Actions>
    </Form>
  )
}
