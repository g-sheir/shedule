import { ScrollArea } from './scroll-area'
import { Dialog } from '@base-ui/react/dialog'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './button'
export function Modal({
  title,
  message,
  busy,
  close,
  children,
}: {
  title: string
  message: string
  busy: boolean
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const viewport = window.visualViewport,
      el = ref.current
    if (!viewport || !el) return
    function fit() {
      if (!viewport || !el || viewport.scale !== 1) return
      el.style.setProperty('--visible-height', viewport.height + 'px')
      el.style.setProperty(
        '--visible-bottom',
        Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px',
      )
      const focused = document.activeElement
      if (focused?.matches('input,[role="combobox"],textarea') && el.contains(focused)) {
        const bounds = el.getBoundingClientRect(),
          rect = focused.getBoundingClientRect()
        if (rect.bottom > bounds.bottom - 76 || rect.top < bounds.top + 60)
          focused.scrollIntoView({ block: 'center' })
      }
    }
    fit()
    viewport.addEventListener('resize', fit)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      viewport.removeEventListener('scroll', fit)
    }
  }, [])
  useEffect(() => {
    if (message) ref.current?.querySelector('.error')?.scrollIntoView({ block: 'nearest' })
  }, [message])
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value && !busy) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="sheetBackdrop" />
        <Dialog.Popup ref={ref} className="sheet" aria-busy={busy}>
          <ScrollArea
            className="sheet-scroll max-h-[inherit]"
            viewportClassName="sheet-viewport overscroll-contain"
            contentClassName="inner"
            label={title}
          >
            <div className="line">
              <Dialog.Title>{title}</Dialog.Title>
              <Button
                size="icon"
                disabled={busy}
                onClick={close}
                aria-label="关闭"
                data-act="close"
              >
                <X />
              </Button>
            </div>
            <div className="contents" inert={busy}>
              {children}
            </div>
            <p className="error" role="alert">
              {message || (busy ? '正在处理，请稍候…' : '')}
            </p>
          </ScrollArea>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
