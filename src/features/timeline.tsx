import { Fragment, useDeferredValue, useState } from 'react'
import { BookOpen, CalendarDays, Heart, Leaf, Map, MapPin, Plus, Sparkles } from 'lucide-react'
import { useDiary } from '@/lib/diary'
import { categories, labels, type Entry } from '@/lib/model'
import { age, longDay, today, weekday } from '@/lib/utils'
import { Button, Choices, Card, Input, PageTitle, Select } from '@/components/ui/controls'
import { Picture, measure, Tag, useEntry } from './entry'
import { Plans, TodayBooks } from './plans'
import { GrowthSummary } from './journal-assistant'
import { Settings } from './settings'

type View = 'growth' | 'outing' | 'history'
function Records({ items, view, filtered }: { items: Entry[]; view: View; filtered?: boolean }) {
  const { page, data, open } = useDiary()
  const { show, add } = useEntry()
  if (!items.length) {
    if (page === 'home' && !data.child.rev && !data.items.length)
      return (
        <div className="empty welcome">
          <Leaf />
          <b>从第一条成长记录开始</b>
          <p className="note">设置孩子的昵称和生日，或从旧版迁移记录。</p>
          <Button variant="soft" onClick={() => open('家庭设置', <Settings />)}>
            设置资料与迁移
          </Button>
        </div>
      )
    return (
      <div className="empty">
        <BookOpen />
        {filtered
          ? '没有找到符合条件的记录'
          : '还没有' + (view === 'history' ? '记录' : labels[view])}
        <Button variant="soft" onClick={() => add(view === 'outing' ? 'outing' : 'growth')}>
          <Plus />
          添加记录
        </Button>
      </div>
    )
  }
  return items.map((x, i) => {
    const year = x.date.slice(0, 4)
    return (
      <Fragment key={x.id}>
        {year !== (items[i - 1]?.date ?? today()).slice(0, 4) && (
          <div className="yearMark">{year} 年</div>
        )}
        <article className={'record ' + x.type}>
          <time className="day" dateTime={x.date}>
            <b>{x.date.slice(-2)}</b>
            {+x.date.slice(5, 7)}月
          </time>
          <div className="rail">
            <span className="dot" />
          </div>
          <Button className="entry" data-open={x.id} onClick={() => show(x)}>
            <div className="entryText">
              <Tag entry={x} />
              <h3>{x.title}</h3>
              {measure(x) && <p>{measure(x)}</p>}
              {x.body && <p>{x.body}</p>}
              {x.place && (
                <span className="meta">
                  <MapPin />
                  {x.place}
                </span>
              )}
            </div>
            {!!x.photos.length && <Picture value={x.photos[0]} count={x.photos.length} />}
          </Button>
        </article>
      </Fragment>
    )
  })
}
const filters = { history: '全部', growth: labels.growth, outing: labels.outing }
export function Home() {
  const {
    data: { child, items },
    go,
  } = useDiary()
  const { add, show } = useEntry()
  const [view, setView] = useState<View>('history')
  const date = today(),
    outings = items.filter((x) => x.type === 'outing')
  const list = items.filter((x) => x.type !== 'plan' && (view === 'history' || x.type === view))
  return (
    <>
      <section className="hero">
        <div>
          <span className="date">
            <CalendarDays />
            {longDay(date)}　星期{weekday(date)[1]}
          </span>
          <h1>
            {child.name.length > 6 ? child.name.slice(0, 6) + '…' : child.name}的成长日记
            <Heart />
          </h1>
          <p>{child.birth ? age(child.birth) : '把一家人的小事，慢慢记下来。'}</p>
          <Button variant="primary" onClick={() => add('growth')}>
            <Plus />
            记一笔
          </Button>
        </div>
      </section>
      <div className="homeGrid">
        <Card>
          <div className="line feedHeader">
            <h2 className="heading">
              <BookOpen />
              最近记录
            </h2>
            <Choices group="filter" options={filters} value={view} onSelect={setView} />
          </div>
          <Records items={list.slice(0, 5)} view={view} />
          {list.length > 5 && (
            <Button variant="soft" size="full" onClick={() => go(view)}>
              查看全部记录
            </Button>
          )}
        </Card>
        <div className="side">
          <TodayBooks />
          <Plans compact />
          <Card>
            <div className="line">
              <h2 className="heading">
                <Map />
                周末足迹
              </h2>
              <Button variant="link" onClick={() => go('outing')}>
                查看全部
              </Button>
            </div>
            <p className="sub">
              已打卡 {outings.length} 次，去过 {new Set(outings.map((x) => x.place)).size} 个地方
            </p>
            {outings.slice(0, 2).map((x) => (
              <Button key={x.id} className="footprint" onClick={() => show(x)}>
                {x.photos.length ? <Picture value={x.photos[0]} style="mini" /> : <MapPin />}
                <div>
                  <b>{x.place}</b>
                  <span className="meta">{longDay(x.date)}</span>
                </div>
              </Button>
            ))}
            <Button className="addPlan" onClick={() => add('outing')}>
              <MapPin />
              添加打卡
            </Button>
          </Card>
        </div>
      </div>
    </>
  )
}
export function Timeline({ page }: { page: View }) {
  const { data, open } = useDiary()
  const { add } = useEntry()
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('')
  const search = useDeferredValue(query.trim().toLowerCase())
  const list = data.items.filter(
    (x) => x.type !== 'plan' && (page === 'history' || x.type === page),
  )
  const places = [...new Set(list.map((x) => x.place))]
  const options = page === 'growth' ? categories : places
  const matches = list.filter(
    (x) =>
      (!category ||
        category === (page === 'history' ? x.type : page === 'growth' ? x.tag : x.place)) &&
      [x.place, x.title, x.body, x.date, x.tag].join(' ').toLowerCase().includes(search),
  )
  return (
    <div className="page">
      <PageTitle
        title={page === 'history' ? '全部记录' : labels[page]}
        description={
          page === 'outing'
            ? '打卡 ' + list.length + ' 次 · ' + places.length + ' 个地点'
            : '共 ' + list.length + ' 条记录'
        }
      >
        <Button variant="primary" onClick={() => add(page === 'history' ? 'growth' : page)}>
          <Plus />
          {page === 'outing' ? '去打卡' : '记一笔'}
        </Button>
      </PageTitle>
      <Card>
        <div className="line filters">
          <Input
            type="search"
            id="query"
            aria-label="搜索记录"
            placeholder="搜索标题、内容或日期"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            id="category"
            label="筛选"
            variant="filter"
            value={category}
            onChange={setCategory}
            options={[
              { value: '', label: page === 'outing' ? '全部地点' : '全部分类' },
              ...(page === 'history'
                ? [
                    { value: 'growth', label: labels.growth },
                    { value: 'outing', label: labels.outing },
                  ]
                : options.filter(Boolean).map((value) => ({ value, label: value }))),
            ]}
          />
        </div>
        {data.ai?.text && page === 'growth' && (
          <Button
            className="mt-3 min-h-10"
            variant="link"
            onClick={() => open('AI 成长小结', <GrowthSummary />)}
          >
            <Sparkles aria-hidden className="size-4" /> AI 成长小结
          </Button>
        )}
        <Records items={matches} view={page} filtered={!!query || !!category} />
      </Card>
    </div>
  )
}
