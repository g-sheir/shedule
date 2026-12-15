import { lazy, Suspense } from 'react'
import {
  BookHeart,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  House,
  LibraryBig,
  MapPin,
  Palette,
  Origami,
} from 'lucide-react'
import { DiaryProvider, useDiary } from '@/lib/diary'
import { labels, type Page } from '@/lib/model'
import { Button } from './ui/controls'
import { Timeline, Home } from '@/features/timeline'
import { Plans } from '@/features/plans'
import { Settings } from '@/features/settings'
const Library = lazy(() => import('@/features/library'))
const Drawing = lazy(() => import('@/features/drawing/studio'))
const OrigamiStudio = lazy(() => import('@/features/origami/studio'))
const Bible = lazy(() => import('@/features/bible/cards'))
const navigation = [
  ['home', '家庭首页', '首页', House],
  ['growth', labels.growth, '成长', BookOpen],
  ['plan', labels.plan, '计划', CalendarCheck],
  ['library', '绘本馆', '绘本', LibraryBig],
  ['drawing', '学画画', '画画', Palette],
  ['origami', '亲子折纸', '折纸', Origami],
  ['bible', '儿童圣经', '圣经', BookHeart],
  ['outing', labels.outing, '周末', MapPin],
] as const
function Header() {
  const { page, go, data, open } = useDiary()
  return (
    <header>
      <div className="wrap bar">
        <Button className="brand" onClick={() => go('home')}>
          <img src="/bud.svg" alt="" />
          小芽时光
        </Button>
        <nav aria-label="主导航">
          {navigation.map(([key, title, short, Icon]) => (
            <Button
              key={key}
              data-go={key}
              aria-label={title}
              className={page === key ? 'on' : ''}
              aria-current={page === key ? 'page' : undefined}
              onClick={() => go(key)}
            >
              <Icon />
              <span className="navLong">{title}</span>
              <span className="navShort">{short}</span>
            </Button>
          ))}
        </nav>
        <Button
          aria-label="家庭设置与迁移"
          className="family"
          onClick={() => open('家庭设置', <Settings />)}
        >
          <span className="avatar" />
          <span>{data.child.name}的家</span>
          <ChevronDown />
        </Button>
      </div>
    </header>
  )
}
function SettingsLink() {
  const { open } = useDiary()
  return <Button onClick={() => open('家庭设置', <Settings />)}>家庭设置与迁移</Button>
}
export function DiaryApp({ page }: { page: Page }) {
  return (
    <DiaryProvider page={page} footer={<SettingsLink />}>
      <Header />
      <main className="wrap">
        <Suspense fallback={<p className="empty">正在打开…</p>}>
          {page === 'home' ? (
            <Home />
          ) : page === 'plan' ? (
            <Plans />
          ) : page === 'library' ? (
            <Library />
          ) : page === 'drawing' ? (
            <Drawing />
          ) : page === 'origami' ? (
            <OrigamiStudio />
          ) : page === 'bible' ? (
            <Bible />
          ) : (
            <Timeline key={page} page={page} />
          )}
        </Suspense>
      </main>
    </DiaryProvider>
  )
}
