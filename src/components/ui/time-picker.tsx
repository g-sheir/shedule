import { Clock3 } from 'lucide-react'
import { Input } from '@base-ui/react/input'
import { Select } from './select'

function timeOptions(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const value = String(index).padStart(2, '0')
    return { value, label: value }
  })
}
const hours = timeOptions(24)
const minutes = timeOptions(60)

export function TimePicker({
  label,
  name,
  value,
  onChange,
}: {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
}) {
  const [hour, minute] = value.split(':')
  return (
    <div className="field">
      <span>{label}</span>
      <Input type="hidden" hidden name={name} value={value} />
      <div
        role="group"
        aria-label={label}
        className="flex items-center rounded-xl border border-solid border-[#dce4d9] bg-white focus-within:border-brand"
      >
        <Select
          variant="time"
          label={label + '小时'}
          options={hours}
          value={hour}
          onChange={(next) => onChange(next + ':' + minute)}
        />
        <span aria-hidden>:</span>
        <Select
          variant="time"
          label={label + '分钟'}
          options={minutes}
          value={minute}
          onChange={(next) => onChange(hour + ':' + next)}
        />
        <Clock3 aria-hidden className="mr-3 ml-auto size-[18px] text-brand" />
      </div>
    </div>
  )
}
