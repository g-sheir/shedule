import { createContext, useContext, useState, useRef, useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { request } from './cloud'
import type { Diary, Page } from './model'
import { today, week } from './utils'
import { Button, Card } from '@/components/ui/controls'
import { Modal } from '@/components/ui/modal'

interface Sheet {
  title: string
  content: ReactNode
}
export type Shelf = 'shelf' | 'upcoming' | 'history'
interface Controller {
  data: Diary
  page: Page
  go: (page: Page) => void
  start: string
  setStart: (value: string) => void
  shelf: Shelf
  setShelf: (tab: Shelf) => void
  open: (title: string, content: ReactNode) => void
  close: () => void
  busy: boolean
  error: (message: string) => void
  run: (task: () => Promise<void>) => Promise<void>
  refresh: () => Promise<void>
  save: <T = unknown>(
    path: string,
    body: unknown,
    message: string | ((result: T) => string),
    after?: (result: T) => void,
    method?: 'PUT' | 'DELETE',
  ) => Promise<void>
}
const DiaryContext = createContext<Controller | null>(null)
export function useDiary() {
  const value = useContext(DiaryContext)
  if (!value) throw Error('缺少家庭数据')
  return value
}
export function DiaryProvider({
  page,
  children,
  footer,
}: {
  page: Page
  children: ReactNode
  footer: ReactNode
}) {
  const navigate = useNavigate({ from: '/' })
  const [sheet, setSheet] = useState<Sheet>()
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  const lock = useRef(false)
  const [shelf, setShelf] = useState<Shelf>('shelf')
  const [start, setStart] = useState(() => week(today()))
  const query = useQuery<Diary>({
    queryKey: ['overview'],
    queryFn: () => request('overview'),
    enabled: !sheet && !busy,
    refetchInterval: 60000,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
  const currentWeek = week(today())
  useEffect(() => {
    setStart(currentWeek)
  }, [currentWeek])
  const refresh = async () => {
    await query.refetch()
  }
  if (!query.data)
    return (
      <Card className="wrap empty mt-10">
        {query.error ? (
          <>
            {query.error.message}
            <Button variant="soft" onClick={refresh}>
              重新连接
            </Button>
          </>
        ) : (
          '正在读取家庭记录…'
        )}
      </Card>
    )
  function go(next: Page) {
    setShelf('shelf')
    setStart(week(today()))
    void navigate({ search: next === 'home' ? {} : { page: next } })
  }
  function open(title: string, content: ReactNode) {
    setMessage('')
    setSheet({ title, content })
  }
  function close() {
    setSheet(undefined)
    setMessage('')
  }
  function error(text: string) {
    if (sheet) setMessage(text)
    else toast.error(text)
  }
  async function run(task: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setMessage('')
    try {
      await task()
    } catch (e) {
      error(e instanceof Error ? e.message : '操作失败，请重试。')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const save: Controller['save'] = (path, body, notice, after, method = 'PUT') =>
    run(async () => {
      const result = await request(path, method, body)
      await refresh()
      close()
      after?.(result)
      toast.success(typeof notice === 'function' ? notice(result) : notice)
    })
  return (
    <DiaryContext.Provider
      value={{
        data: query.data,
        page,
        go,
        start,
        setStart,
        shelf,
        setShelf,
        open,
        close,
        busy,
        error,
        run,
        refresh,
        save,
      }}
    >
      {children}
      <div className="footer px-3">
        <span id="status">
          {busy || query.isFetching
            ? '正在同步…'
            : query.isError
              ? '连接中断，显示上次读取的记录'
              : (query.data.local ? '本机服务' : '云端') + '已同步'}
        </span>
        <Button onClick={refresh} disabled={busy || query.isFetching}>
          刷新
        </Button>
        {footer}
      </div>
      {sheet && (
        <Modal key={sheet.title} title={sheet.title} message={message} busy={busy} close={close}>
          {sheet.content}
        </Modal>
      )}
    </DiaryContext.Provider>
  )
}
