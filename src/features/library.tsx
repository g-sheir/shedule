import { StoryEntry } from './storyroom/entry'
import { useState } from 'react'
import { BookOpen, CalendarDays, Pencil, Plus } from 'lucide-react'
import { Actions, Form, DeleteButton } from '@/components/forms'
import {
  Button,
  Card,
  Choices,
  Input,
  Meter,
  PageTitle,
  TextField,
  TextArea,
} from '@/components/ui/controls'
import { useDiary } from '@/lib/diary'
import { shift, shortDay, today, week } from '@/lib/utils'
import type { Book } from '@/lib/model'
import { Art, Cover } from '@/components/illustration'
import { TaskRow } from './plans'
import { Schedule } from './schedule'
import { Creator } from './creator'
import { useReader } from './use-reader'

const tabs = { shelf: '我的书架', upcoming: '待讲计划', history: '已讲记录' }
export default function Library() {
  const {
    data: { books, readings, ai },
    open,
    shelf,
    setShelf,
  } = useDiary()
  const start = week(today()),
    end = shift(start, 6)
  const sessions = readings.filter((r) => r.date >= start && r.date <= end)
  const count = sessions.filter((r) => r.done).length
  function add(plan = false) {
    open('添加绘本', <BookEditor plan={plan} />)
  }
  return (
    <div className="page library">
      <PageTitle
        title="绘本馆"
        description={
          '藏书 ' + books.length + ' 本 · 已共读 ' + readings.filter((x) => x.done).length + ' 次'
        }
      >
        <Button variant="primary" data-library="new" onClick={() => add()}>
          <Plus />
          添加绘本
        </Button>
      </PageTitle>
      <StoryEntry />
      <section className="createBanner">
        <div>
          <h2>今天讲个新故事</h2>
          <p>{ai?.text ? '写下灵感，让 AI 编成绘本' : '选主题创作，或为自己的故事配图'}</p>
          <Button
            variant="primary"
            data-story="create"
            onClick={() => open('生成绘本', <Creator />)}
          >
            <BookOpen />
            生成绘本
          </Button>
        </div>
        <Art
          story={{
            hero: 0,
            friend: 2,
            question: '',
            pages: [{ scene: 7, pose: 0, companion: 3, prop: 0, copy: '' }],
          }}
        />
      </section>
      <section className="readingBanner">
        <div>
          <b>本周共读</b>
          <p>
            已讲 <strong>{count}</strong> / {sessions.length} 次
          </p>
          <Meter
            percent={sessions.length ? (count / sessions.length) * 100 : 0}
            label="本周共读完成度"
          />
        </div>
        <Button
          variant="secondary"
          data-library="schedule"
          onClick={() => (books.length ? open('安排共读', <Schedule />) : add(true))}
        >
          <CalendarDays />
          安排共读
        </Button>
      </section>
      <Card>
        <Choices
          group="shelf"
          value={shelf}
          options={tabs}
          onSelect={setShelf}
          className="libraryTabs"
        />
        {!books.length ? (
          <div className="empty newShelf">
            <div className="miniShelf">
              {[0, 1, 3].map((i) => (
                <Cover key={i} index={i} />
              ))}
            </div>
            <b>书架还空着</b>
            <p className="note">生成一本可以翻阅的故事，或录入家里的纸质书。</p>
            <Button variant="soft" onClick={() => add()}>
              录入纸质书
            </Button>
          </div>
        ) : shelf === 'shelf' ? (
          <Bookshelf />
        ) : (
          <Agenda history={shelf === 'history'} />
        )}
      </Card>
    </div>
  )
}
function Agenda({ history }: { history: boolean }) {
  const { data } = useDiary()
  const list = data.readings.filter((r) => r.done === history)
  if (history) list.reverse()
  if (!list.length)
    return <div className="empty">{history ? '讲过的绘本会出现在这里' : '还没有待讲的绘本'}</div>
  return list.map((r) => (
    <div key={r.id} className="agendaItem">
      <TaskRow task={r} />
      {r.note && <p className="note">{r.note}</p>}
    </div>
  ))
}
function Bookshelf() {
  const {
    data: { books },
    byBook,
    open,
  } = useDiary()
  const { read } = useReader()
  const [search, setSearch] = useState('')
  const list = books.filter((b) =>
    (b.title + ' ' + b.author).toLowerCase().includes(search.trim().toLowerCase()),
  )
  return (
    <>
      <Input
        type="search"
        id="bookSearch"
        aria-label="搜索绘本"
        placeholder="搜索书名或作者"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {!list.length ? (
        <div className="empty">没有找到这本绘本</div>
      ) : (
        <div className="shelf">
          {list.map((b) => {
            const { sessions, index } = byBook.get(b.id)!
            const total = sessions.filter((r) => r.done).length,
              next = sessions.find((r) => !r.done)

            const detail = () => open('绘本详情', <BookDetails book={b} index={index} />)
            return (
              <div className="shelfItem" key={b.id}>
                <Button
                  className="bookCard"
                  data-readbook={b.story ? b.id : undefined}
                  onClick={() => (b.story ? read(b) : detail())}
                >
                  <Cover story={b.story} index={index} />
                  <strong>{b.title}</strong>
                  <span className="bookAuthor">
                    {b.story ? b.pageCount + ' 页 · 在线阅读' : b.author || '作者未填写'}
                  </span>
                  <span className="bookCount">
                    {total ? '已讲 ' + total + ' 次' : '未讲过'}
                    {next ? ' · ' + shortDay(next.date) : ''}
                  </span>
                </Button>
                {b.story && (
                  <Button className="bookInfo" onClick={detail}>
                    详情与排期
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
function BookDetails({ book: b, index }: { book: Book; index: number }) {
  const { open, byBook } = useDiary()
  const { read } = useReader()
  const list = byBook.get(b.id)?.sessions ?? [],
    done = list.filter((r) => r.done).reverse(),
    pending = list.filter((r) => !r.done)
  return (
    <>
      <div className="bookDetail">
        <Cover story={b.story} index={index} />
        <div>
          <h3>{b.title}</h3>
          <p className="note">{b.author}</p>
          <span className="tag">已讲 {done.length} 次</span>
        </div>
      </div>
      {b.note && <p className="bodyText">{b.note}</p>}
      {b.story && (
        <Button variant="primary" size="full" className="readNow" onClick={() => read(b)}>
          <BookOpen />
          在线阅读 · {b.pageCount} 页
        </Button>
      )}
      <Button
        variant="primary"
        size="full"
        onClick={() => open('安排共读', <Schedule bookId={b.id} />)}
      >
        <CalendarDays />
        安排这本书
      </Button>
      {!!pending.length && <h3>待讲计划</h3>}
      {pending.map((r) => (
        <TaskRow key={r.id} task={r} />
      ))}
      {!!done.length && <h3>已讲记录</h3>}
      {done.map((r) => (
        <TaskRow key={r.id} task={r} />
      ))}
      <div className="actions">
        <DeleteButton
          title="删除绘本"
          path={'books/' + b.id}
          rev={b.rev}
          description={
            '将删除《' + b.title + '》及其全部 ' + list.length + ' 条讲读安排和历史，无法撤销。'
          }
        >
          删除绘本
        </DeleteButton>
        <Button variant="secondary" onClick={() => open('编辑绘本', <BookEditor book={b} />)}>
          <Pencil />
          编辑绘本
        </Button>
      </div>
    </>
  )
}
function BookEditor({ book, plan }: { book?: Book; plan?: boolean }) {
  const { open, save, setShelf } = useDiary()
  return (
    <Form
      submit={(fields) => {
        const id = book?.id ?? crypto.randomUUID()
        return save('books/' + id, { ...fields, rev: book?.rev }, '绘本已保存', () => {
          setShelf('shelf')
          if (plan) open('安排共读', <Schedule bookId={id} />)
        })
      }}
    >
      <TextField
        label="书名"
        name="title"
        required
        maxLength={80}
        placeholder="输入绘本名称"
        defaultValue={book?.title}
      />
      <TextField label="作者（选填）" name="author" maxLength={60} defaultValue={book?.author} />
      <TextArea label="讲读提示（选填）" name="note" maxLength={1000} defaultValue={book?.note} />
      <Actions label={plan ? '保存并排期' : '保存绘本'} />
    </Form>
  )
}
