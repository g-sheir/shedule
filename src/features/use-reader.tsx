import { lazy, Suspense } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Book, Reading, Story } from '@/lib/model'
import { useDiary } from '@/lib/diary'
import { request } from '@/lib/cloud'
const Reader = lazy(() => import('./reader'))
export type Illustrated = Book & { story: Story }
export type ReaderProps = { book: Illustrated; session?: Reading; at: number }

export function useReader() {
  const { run, open, save } = useDiary()
  const cache = useQueryClient()
  function show(book: Illustrated, session?: Reading, at = 0) {
    open(
      book.title,
      <Suspense fallback={<p className="empty">正在打开绘本…</p>}>
        <Reader book={book} at={at} session={session} />
      </Suspense>,
    )
  }
  function read(summary: Book, session?: Reading) {
    return run(async () => {
      const book = await cache.fetchQuery<Illustrated>({
        queryKey: ['book', summary.id, summary.rev],
        queryFn: () => request('books/' + summary.id),
        staleTime: Infinity,
      })
      show(book, session)
    })
  }
  function toggle(r: Reading) {
    return save(
      'readings/' + r.id,
      { ...r, done: !r.done },
      r.done ? '已取消完成' : '本次共读已完成',
    )
  }
  return { show, read, toggle }
}
