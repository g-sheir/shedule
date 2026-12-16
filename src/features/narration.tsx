import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { LoaderCircle, Square, Volume2 } from 'lucide-react'
import { checkSession } from '@/lib/cloud'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Illustrated } from './use-reader'

type Page = { book: Illustrated; index: number }

async function synthesize({ book, index }: Page, signal: AbortSignal) {
  const response = await fetch('/api/ai/speech', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-Bud-Request': '1' },
    body: JSON.stringify({ id: book.id, rev: book.rev, index }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
  })
  checkSession(response)
  if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'audio/wav') {
    const result = await response.json().catch(() => null)
    throw new Error(typeof result?.error === 'string' ? result.error : '语音生成失败，请稍后重试。')
  }
  const blob = await response.blob()
  if (!blob.size) throw new Error('没有收到语音，请重试。')
  return blob
}

export function Narration({ book, index }: Page) {
  // Retain audio only while this book revision is open; each page owns its playback lifecycle.
  const clips = useMemo(() => new Map<number, Blob>(), [book.id, book.rev])
  return (
    <PagePlayer
      key={[book.id, book.rev, index].join(':')}
      book={book}
      index={index}
      clips={clips}
    />
  )
}

function PagePlayer({ book, index, clips }: Page & { clips: Map<number, Blob> }) {
  const [confirm, setConfirm] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'blocked'>('idle')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  function stop() {
    active.current?.abort()
    active.current = null
    setStatus('idle')
  }

  async function start() {
    if (active.current) return
    setConfirm(false)
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    let clip = clips.get(index)
    if (!clip) {
      setStatus('loading')
      try {
        clip = await synthesize({ book, index }, signal)
      } catch (error) {
        if (signal.aborted) return
        stop()
        toast.error(
          error instanceof TypeError || !(error instanceof Error)
            ? '朗读连接失败，请检查网络后重试。'
            : error.name === 'TimeoutError'
              ? '朗读请求超时，请稍后重试。'
              : error.message,
        )
        return
      }
      if (signal.aborted) return
      clips.set(index, clip)
    }

    const url = URL.createObjectURL(clip)
    const audio = new Audio(url)
    signal.addEventListener(
      'abort',
      () => {
        audio.onended = null
        audio.onerror = null
        audio.pause()
        URL.revokeObjectURL(url)
      },
      { once: true },
    )
    audio.onended = stop
    function playbackError() {
      clips.delete(index)
      stop()
      toast.error('浏览器无法播放本页音频。')
    }
    audio.onerror = playbackError
    setStatus('playing')
    try {
      await audio.play()
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof Error && error.name === 'NotSupportedError') return playbackError()
      stop()
      setStatus('blocked')
      toast.info('语音已就绪，请点击播放。')
    }
  }

  const loading = status === 'loading'
  const busy = loading || status === 'playing'
  const cached = clips.has(index)
  const labels = {
    idle: cached ? '重播' : '朗读',
    loading: '取消合成',
    playing: '停止',
    blocked: '播放',
  }
  function toggle() {
    if (busy) stop()
    else if (cached) void start()
    else setConfirm(true)
  }
  const Icon = loading ? LoaderCircle : busy ? Square : Volume2
  return (
    <>
      <Button
        data-story="narrate"
        className="whitespace-nowrap text-brand"
        aria-haspopup={!cached && !busy ? 'dialog' : undefined}
        onClick={toggle}
      >
        <Icon aria-hidden className={loading ? 'motion-safe:animate-spin' : undefined} />
        {labels[status]}
      </Button>
      <AlertDialog.Root open={confirm} onOpenChange={setConfirm}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop forceRender className="fixed inset-0 z-30 bg-black/25" />
          <AlertDialog.Popup className="fixed inset-0 z-40 m-auto h-fit max-h-[calc(100dvh-24px)] w-[min(352px,calc(100vw-24px))] overflow-hidden rounded-[20px] bg-white shadow-xl outline-none">
            <ScrollArea
              className="max-h-[inherit]"
              viewportClassName="overscroll-contain"
              contentClassName="p-5"
            >
              <AlertDialog.Title className="text-lg">朗读本页</AlertDialog.Title>
              <AlertDialog.Description className="mt-2 text-[0.95rem] text-[#526354]">
                仅将第 {index + 1} 页正文发送给 DeepSeek
                合成语音，可能产生费用。本次阅读中重播该页无需再次合成。
              </AlertDialog.Description>
              <div className="mt-5 flex justify-end gap-3">
                <AlertDialog.Close render={<Button variant="secondary" />}>取消</AlertDialog.Close>
                <Button variant="primary" onClick={start}>
                  确认朗读
                </Button>
              </div>
            </ScrollArea>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  )
}
