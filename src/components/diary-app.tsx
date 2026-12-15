import { lazy, Suspense } from 'react'
import { Navigation } from './navigation'
import { DiaryProvider, useDiary } from '@/lib/diary'
import type { Page } from '@/lib/model'
import { Button } from './ui/controls'
import { Timeline, Home } from '@/features/timeline'
import { Plans } from '@/features/plans'
import { Settings } from '@/features/settings'
const Library = lazy(() => import('@/features/library'))
const Drawing = lazy(() => import('@/features/drawing/studio'))
const OrigamiStudio = lazy(() => import('@/features/origami/studio'))
const Bible = lazy(() => import('@/features/bible/cards'))
function SettingsLink() {
  const { open } = useDiary()
  return <Button onClick={() => open('家庭设置', <Settings />)}>家庭设置与迁移</Button>
}
export function DiaryApp({ page }: { page: Page }) {
  return (
    <div className="diary-shell">
      <DiaryProvider page={page} footer={<SettingsLink />}>
        <Navigation />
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
    </div>
  )
}
