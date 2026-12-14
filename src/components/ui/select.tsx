import { ScrollArea } from './scroll-area'
import { Select as Base } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

const inputStyle =
  'min-h-[46px] justify-between rounded-xl border border-solid border-[#dce4d9] bg-white px-3 text-base font-normal data-[popup-open]:border-brand'
const variants = {
  field: inputStyle + ' w-full',
  filter: inputStyle,
  compact: 'h-9 rounded-lg px-1.5 font-semibold hover:bg-[#eff6ec] data-[popup-open]:bg-[#eff6ec]',
  page: 'min-h-11 px-1 text-base text-[#675e4d] tabular-nums',
  time: 'min-h-11 w-14 rounded-[10px] px-1 text-base font-normal tabular-nums hover:bg-[#eff6ec] data-[popup-open]:bg-[#eff6ec]',
}

type SelectProps<T extends string | number> = {
  id?: string
  name?: string
  label: string
  variant?: keyof typeof variants
  options: { value: T; label: string; disabled?: boolean }[]
  value?: T
  defaultValue?: T
  disabled?: boolean
  onChange?: (value: T) => void
}

export function Select<T extends string | number>({
  id,
  name,
  label,
  variant = 'field',
  options,
  value,
  defaultValue,
  disabled,
  onChange,
}: SelectProps<T>) {
  const trigger = (
    <Base.Trigger
      id={id}
      aria-label={variant === 'field' ? undefined : label}
      data-slot="select-trigger"
      className={cn(
        'group min-w-0 max-w-full gap-1 select-none disabled:cursor-not-allowed',
        variants[variant],
      )}
    >
      <Base.Value className="min-w-0 truncate" />
      <Base.Icon className="flex shrink-0 text-brand transition-transform group-data-[popup-open]:rotate-180">
        <ChevronDown className="size-4" />
      </Base.Icon>
    </Base.Trigger>
  )
  return (
    <Base.Root<T>
      name={name}
      items={options}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange?.(next)
      }}
    >
      {variant === 'field' ? (
        <div className="field">
          <Base.Label className="mb-1.5 block">{label}</Base.Label>
          {trigger}
        </div>
      ) : (
        trigger
      )}
      <Base.Portal>
        <Base.Positioner
          alignItemWithTrigger={false}
          sideOffset={5}
          align="start"
          collisionPadding={8}
          className="z-[70]"
        >
          <Base.Popup className="min-w-[max(var(--anchor-width),110px)] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl bg-white text-base text-ink shadow-[0_8px_32px_#24352926] ring-1 ring-[#dce4d9] outline-none">
            <ScrollArea
              className="max-h-[min(var(--available-height),17rem)]"
              viewport={<Base.List tabIndex={-1} />}
              viewportClassName="overscroll-contain outline-none"
              contentClassName="p-1"
            >
              {options.map((item) => (
                <Base.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                  className="relative flex min-h-10 cursor-pointer items-center rounded-lg py-1.5 pr-9 pl-3 outline-none select-none data-selected:font-medium data-selected:text-brand data-highlighted:bg-[#edf5ea] data-disabled:cursor-not-allowed data-disabled:opacity-35"
                >
                  <Base.ItemText className="wrap-anywhere">{item.label}</Base.ItemText>
                  <Base.ItemIndicator className="absolute right-2.5 flex">
                    <Check className="size-4" />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </ScrollArea>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
