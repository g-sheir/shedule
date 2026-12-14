import { ScrollArea } from './scroll-area'
import { lazy, Suspense, useState, useId, useSyncExternalStore } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { CalendarDays, X } from 'lucide-react'
import { today, longDay, cn } from '@/lib/utils'
import { Button } from './button'
import { Input } from './controls'

const Calendar = lazy(() => import('./calendar'))
const compact = '(max-width: 640px), (max-height: 780px)'
function subscribe(callback: () => void) {
  const query = window.matchMedia(compact)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}
type DatePickerProps = {
  label: string
  name: string
  value: string
  onChange: (day: string) => void
  min?: string
  max?: string
  required?: boolean
}
export function DatePicker({
  label,
  name,
  value,
  onChange,
  min = '1900-01-01',
  max,
  required,
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const small = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(compact).matches,
    () => false,
  )
  const title = useId(),
    display = useId()
  const now = today()
  function select(day: string) {
    onChange(day)
    setOpen(false)
  }
  const trigger = (
    <Button
      aria-labelledby={title + ' ' + display}
      className="min-h-[46px] w-full justify-between gap-1 rounded-xl border border-solid border-[#dce4d9] bg-white px-3 text-base font-normal data-[popup-open]:border-brand"
    >
      <span id={display} className={cn('whitespace-nowrap', !value && 'text-[#778479]')}>
        {value ? longDay(value) : '请选择日期'}
      </span>
      <CalendarDays aria-hidden className="size-[18px] text-brand" />
    </Button>
  )
  const content = (
    <ScrollArea
      className="max-h-[inherit]"
      viewportClassName="overscroll-contain"
      contentClassName="calendar-panel px-4 pb-4 pt-3"
      label={label}
    >
      <div className="calendar-heading mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-[#627066]">{label}</span>
        <Button aria-label="关闭日历" size="icon" onClick={() => setOpen(false)}>
          <X className="size-4" />
        </Button>
      </div>
      <Suspense
        fallback={<div className="grid h-72 place-items-center text-brand">正在打开日历…</div>}
      >
        <Calendar value={value} min={min} max={max} onSelect={select} />
      </Suspense>
      <div className="calendar-actions mt-3 flex justify-between border-0 border-t border-solid border-[#e8eee5] pt-3">
        {!required && (
          <Button variant="link" disabled={!value} onClick={() => select('')}>
            清除日期
          </Button>
        )}
        <Button
          className="ml-auto"
          variant="soft"
          disabled={now < min || (!!max && now > max)}
          onClick={() => select(now)}
        >
          今天
        </Button>
      </div>
    </ScrollArea>
  )
  const panel =
    'calendar-surface w-[min(332px,calc(100vw-24px))] overflow-hidden rounded-[20px] bg-white shadow-[0_8px_42px_#24352930] ring-1 ring-[#e4ecdf] outline-none'
  return (
    <div className="field" data-slot="date-picker">
      <span id={title}>{label}</span>
      <Input hidden type="hidden" name={name} value={value} />
      {small ? (
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger render={trigger} />
          <Dialog.Portal>
            <Dialog.Backdrop forceRender className="fixed inset-0 z-30 bg-black/25" />
            <Dialog.Popup
              aria-label={label}
              className={cn(panel, 'fixed inset-0 z-40 m-auto h-fit max-h-[calc(100dvh-16px)]')}
            >
              {content}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger render={trigger} />
          <Popover.Portal>
            <Popover.Positioner className="z-40" sideOffset={6} align="start" collisionPadding={10}>
              <Popover.Popup aria-label={label} className={cn(panel, 'max-h-(--available-height)')}>
                {content}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  )
}
