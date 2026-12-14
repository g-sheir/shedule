// shadcn/ui Base Nova calendar, adapted for the diary's single-date fields.
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DayPicker, useDayPicker, type DropdownProps } from 'react-day-picker'
import { Select } from './select'
import { zhCN } from 'date-fns/locale/zh-CN'
import { addYears, endOfYear } from 'date-fns'
import { dateOf, fmt, longDay, today } from '@/lib/utils'
import { buttonVariants } from './button'

function CalendarSelect({
  unit,
  options = [],
  value,
  disabled,
  'aria-label': label,
}: DropdownProps & { unit: 'month' | 'year' }) {
  const { months, goToMonth } = useDayPicker()
  const current = months[0].date
  return (
    <Select
      variant="compact"
      label={label ?? (unit === 'year' ? '选择年份' : '选择月份')}
      options={options}
      disabled={disabled}
      value={Number(value)}
      onChange={(next) =>
        goToMonth(
          new Date(
            unit === 'year' ? next : current.getFullYear(),
            unit === 'month' ? next : current.getMonth(),
            1,
          ),
        )
      }
    />
  )
}

function MonthsDropdown(props: DropdownProps) {
  return <CalendarSelect {...props} unit="month" />
}
function YearsDropdown(props: DropdownProps) {
  return <CalendarSelect {...props} unit="year" />
}

const monthButton = buttonVariants({
  className: 'absolute top-0 size-9 rounded-full hover:bg-[#eff6ec] aria-disabled:opacity-30',
})
export default function Calendar({
  value,
  min,
  max,
  onSelect,
}: {
  value: string
  min: string
  max?: string
  onSelect: (day: string) => void
}) {
  const [month, setMonth] = useState(() => dateOf(value || today()))
  const start = dateOf(min)
  // Extend the year menu as the user moves forward, without rendering thousands of options.
  const end = max
    ? dateOf(max)
    : endOfYear(addYears(month, Math.min(10, 9999 - month.getFullYear())))
  return (
    <DayPicker
      lang="zh-CN"
      locale={zhCN}
      weekStartsOn={1}
      mode="single"
      required
      month={month}
      onMonthChange={setMonth}
      startMonth={start}
      endMonth={end}
      selected={value ? dateOf(value) : undefined}
      disabled={[{ before: start }, ...(max ? [{ after: dateOf(max) }] : [])]}
      onSelect={(date) => onSelect(fmt(date))}
      captionLayout="dropdown"
      navLayout="around"
      showOutsideDays
      labels={{
        labelNext: () => '下个月',
        labelPrevious: () => '上个月',
        labelYearDropdown: () => '选择年份',
        labelMonthDropdown: () => '选择月份',
        labelDayButton: (date) => longDay(fmt(date)),
        labelGrid: (date) => date.getFullYear() + '年' + (date.getMonth() + 1) + '月',
      }}
      formatters={{
        formatMonthDropdown: (date) => date.getMonth() + 1 + '月',
        formatYearDropdown: (date) => date.getFullYear() + '年',
        formatWeekdayName: (date) => '日一二三四五六'[date.getDay()],
      }}
      classNames={{
        month: 'relative',
        button_previous: monthButton + ' left-0',
        button_next: monthButton + ' right-0',
        month_caption: 'flex h-9 items-center justify-center px-9',
        dropdowns: 'flex gap-1',
        month_grid: 'mt-2 w-full table-fixed border-collapse',
        weekday: 'h-8 p-0 text-[13px] font-normal text-[#758176]',
        day: 'p-0 text-center tabular-nums',
        day_button: buttonVariants({
          className:
            'size-full aspect-square rounded-full text-[15px] hover:bg-[#edf5ea] disabled:opacity-30 disabled:cursor-not-allowed',
        }),
        today:
          '[&_button]:font-bold [&_button]:ring-1 [&_button]:ring-inset [&_button]:ring-brand [&_button]:text-brand',
        selected: '[&_button]:bg-brand! [&_button]:text-white!',
        outside: 'text-[#97a398]',
      }}
      components={{
        MonthsDropdown,
        YearsDropdown,
        Chevron: ({ orientation }) => {
          const Icon = orientation === 'left' ? ChevronLeft : ChevronRight
          return <Icon aria-hidden className="size-5" />
        },
      }}
    />
  )
}
