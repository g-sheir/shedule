import { CalendarCheck, Check, ChevronLeft, ChevronRight, LibraryBig, Plus } from 'lucide-react'
import { useDiary } from '@/lib/diary'
import { cn, shift, week, weekday, shortDay, today } from '@/lib/utils'
import { type Reading, type Entry } from '@/lib/model'
import { Button, Card, Meter, PageTitle } from '@/components/ui/controls'
import { useEntry } from './entry'
import { SessionEditor, Schedule } from './schedule'
import { useReader } from './use-reader'

type Task = Entry | Reading
export function TaskRow({ task, withDay = true }: { task: Task; withDay?: boolean }) {
  const { data, open, busy } = useDiary()
  const { show, toggle } = useEntry()
  const reader = useReader()
  const reading = 'bookId' in task
  const book = reading ? data.books.find((b) => b.id === task.bookId) : undefined
  const title = reading ? '共读《' + (book?.title ?? '绘本') + '》' : task.title
  const day =
    task.date === today()
      ? '今天'
      : (task.date.slice(0, 4) === today().slice(0, 4) ? shortDay(task.date) : task.date) +
        ' ' +
        weekday(task.date)
  return (
    <div className={cn('task', reading && 'readingTask', task.done && 'done')}>
      <Button
        className="check"
        disabled={busy}
        role="checkbox"
        aria-checked={task.done}
        aria-label={(task.done ? '取消完成' : '标记完成') + title}
        data-readcheck={reading ? task.id : undefined}
        data-check={!reading ? task.id : undefined}
        onClick={() => (reading ? reader.toggle(task) : toggle(task))}
      >
        <Check />
      </Button>
      <Button
        className="taskText"
        data-session={reading ? task.id : undefined}
        onClick={() => (reading ? open('共读详情', <SessionEditor session={task} />) : show(task))}
      >
        <span>{title}</span>
        <time>
          {withDay ? day + ' ' : ''}
          {reading ? task.time : ''}
        </time>
      </Button>
      {reading && book?.story && (
        <Button
          variant="soft"
          className="openFromPlan"
          data-readbook={book.id}
          onClick={() => reader.read(book, task)}
        >
          阅读
        </Button>
      )}
    </div>
  )
}
export function TodayBooks() {
  const {
    data: { books, readings },
    go,
    open,
  } = useDiary()
  if (!books.length) return null
  const now = readings.filter((r) => r.date === today()),
    next = readings.find((r) => r.date > today() && !r.done)
  return (
    <Card className="todayBooks">
      <div className="line">
        <h2 className="heading">
          <LibraryBig />
          今日共读
        </h2>
        <Button variant="link" onClick={() => go('library')}>
          我的书架
        </Button>
      </div>
      {now.length ? (
        now.map((r) => <TaskRow withDay={false} task={r} key={r.id} />)
      ) : next ? (
        <Button
          className="nextRead"
          onClick={() => open('共读详情', <SessionEditor session={next} />)}
        >
          下次 · {shortDay(next.date)} {next.time}《{books.find((b) => b.id === next.bookId)?.title}
          》
        </Button>
      ) : (
        <Button className="addPlan" onClick={() => open('安排共读', <Schedule />)}>
          安排共读
        </Button>
      )}
    </Card>
  )
}
export function Plans({ compact = false }) {
  const { data, go, start: chosen, setStart } = useDiary()
  const { add } = useEntry()
  const start = compact ? week(today()) : chosen,
    end = shift(start, 6)
  const stamp = (task: Task) => task.date + ('time' in task ? task.time : '')
  const tasks = [...data.items.filter((x) => x.type === 'plan'), ...data.readings]
    .filter((x) => x.date >= start && x.date <= end)
    .sort((a, b) => stamp(a).localeCompare(stamp(b)))
  const count = tasks.filter((x) => x.done).length,
    pct = tasks.length ? Math.round((count / tasks.length) * 100) : 0
  const content = (
    <Card>
      {compact ? (
        <div className="line">
          <h2 className="heading orange">
            <CalendarCheck />
            本周家庭计划
          </h2>
          <Button variant="link" onClick={() => go('plan')}>
            查看全部
          </Button>
        </div>
      ) : (
        <div className="line">
          <div className="dateControl">
            <Button size="icon" onClick={() => setStart(shift(start, -7))} aria-label="上一周">
              <ChevronLeft />
            </Button>
            <b>
              <span>{start.slice(0, 4)}年</span>
              <span>
                {shortDay(start)} – {shortDay(end)}
              </span>
            </b>
            <Button size="icon" onClick={() => setStart(shift(start, 7))} aria-label="下一周">
              <ChevronRight />
            </Button>
          </div>
          <Button variant="soft" onClick={() => setStart(week(today()))}>
            本周
          </Button>
        </div>
      )}
      <div className="progressText">
        <span>
          已完成 <strong>{count}</strong> / {tasks.length} 项
        </span>
        <strong>{pct}%</strong>
      </div>
      <Meter percent={pct} label="本周计划完成度" />
      {tasks.length ? (
        tasks.map((t) => <TaskRow key={('bookId' in t ? 'r' : 'p') + t.id} task={t} />)
      ) : (
        <div className="empty">这周还没有安排</div>
      )}
      <Button className="addPlan" onClick={() => add('plan')}>
        <Plus />
        添加计划
      </Button>
    </Card>
  )
  return compact ? (
    content
  ) : (
    <div className="page">
      <PageTitle title="家庭计划" description="和家人一起，把计划变成回忆">
        <Button variant="primary" onClick={() => add('plan')}>
          <Plus />
          新建计划
        </Button>
      </PageTitle>
      {content}
    </div>
  )
}
