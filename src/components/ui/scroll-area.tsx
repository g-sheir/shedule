import { ScrollArea as Base } from '@base-ui/react/scroll-area'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ScrollAreaProps = {
  children: ReactNode
  className?: string
  viewportClassName?: string
  contentClassName?: string
  label?: string
  /** Compose with controls such as Select.List so there is only one scrolling element. */
  viewport?: ReactElement
}

export function ScrollArea({
  children,
  className,
  viewportClassName,
  contentClassName,
  label,
  viewport,
}: ScrollAreaProps) {
  return (
    <Base.Root data-slot="scroll-area" className={cn('min-h-0 overflow-hidden', className)}>
      <Base.Viewport
        data-slot="scroll-area-viewport"
        render={viewport}
        {...(label && { role: 'region', 'aria-label': label })}
        className={cn(
          'max-h-[inherit] rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand/50',
          viewportClassName,
        )}
        style={{ overflowX: 'hidden', overflowY: 'auto' }}
      >
        <Base.Content className={contentClassName} style={{ minWidth: 0 }}>
          {children}
        </Base.Content>
      </Base.Viewport>
      <Base.Scrollbar
        data-slot="scroll-area-scrollbar"
        className={cn(
          'group/scrollbar z-10 w-3 px-1 py-3 opacity-0 pointer-coarse:pointer-events-none',
          'transition-opacity duration-300 motion-reduce:transition-none',
          'data-[hovering]:opacity-70 data-[scrolling]:opacity-100 data-[scrolling]:duration-100',
          'hover:opacity-100 active:opacity-100',
        )}
      >
        <Base.Thumb
          data-slot="scroll-area-thumb"
          className="rounded-full bg-[#66836e]/65 transition-colors group-hover/scrollbar:bg-brand group-active/scrollbar:bg-brand motion-reduce:transition-none forced-colors:bg-[CanvasText]"
        />
      </Base.Scrollbar>
    </Base.Root>
  )
}
