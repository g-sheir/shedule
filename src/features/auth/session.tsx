import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { Button, Card } from '@/components/ui/controls'
import { request } from '@/lib/cloud'
import { Login } from './login'

export type Session = {
  account: string | null
  mode: 'local' | 'gateway'
  first: boolean
  remainingMs: number | null
}

const Account = createContext('')
export const useAccount = () => useContext(Account)

export function SessionGate({ children }: { children: ReactNode }) {
  const cache = useQueryClient()
  const { data, error, refetch } = useQuery<Session>({
    queryKey: ['session'],
    queryFn: () => request('auth/session'),
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
  useEffect(() => {
    const reset = () => {
      cache.clear()
      window.location.reload()
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) reset()
    }
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('bud-session') : null
    channel?.addEventListener('message', reset)
    window.addEventListener('bud-session-expired', reset)
    window.addEventListener('pageshow', restore)
    const timer = data?.remainingMs != null ? window.setTimeout(reset, data.remainingMs) : undefined
    return () => {
      channel?.close()
      window.removeEventListener('bud-session-expired', reset)
      window.removeEventListener('pageshow', restore)
      window.clearTimeout(timer)
    }
  }, [cache, data?.remainingMs])
  if (!data) {
    return (
      <Card className="wrap empty mt-10">
        {error ? (
          <>
            {error.message}
            <Button variant="soft" onClick={() => refetch()}>
              重新连接
            </Button>
          </>
        ) : (
          '正在打开小芽时光…'
        )}
      </Card>
    )
  }
  if (!data.account) return <Login session={data} />
  return <Account.Provider value={data.account}>{children}</Account.Provider>
}
