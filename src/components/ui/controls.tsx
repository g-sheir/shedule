import { Input } from '@base-ui/react/input'
import { Progress } from '@base-ui/react/progress'
import type { ReactNode, ComponentProps } from 'react'
import { Button } from './button'
import { cn } from '@/lib/utils'

export { Button, Input }
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
export function TextField({ label, ...props }: { label: string } & ComponentProps<typeof Input>) {
  return (
    <Field label={label}>
      <Input {...props} />
    </Field>
  )
}
export function TextArea({ label, ...props }: { label: string } & ComponentProps<'textarea'>) {
  return (
    <Field label={label}>
      <textarea {...props} />
    </Field>
  )
}
export function Select({
  options,
  ...props
}: { options: Record<string, string> | string[] } & ComponentProps<'select'>) {
  return (
    <select {...props}>
      {Object.entries(options).map(([key, value]) => (
        <option key={key} value={key}>
          {value}
        </option>
      ))}
    </select>
  )
}
export function CheckInput(props: ComponentProps<'input'>) {
  return <input type="checkbox" {...props} />
}
export function Choices<K extends string>({
  options,
  value,
  onSelect,
  group,
  className,
}: {
  options: Record<K, string>
  value: K
  onSelect: (key: K) => void
  group: string
  className?: string
}) {
  return (
    <div className={cn('tabs', className)}>
      {(Object.keys(options) as K[]).map((k) => (
        <Button
          key={k}
          {...{ ['data-' + group]: k }}
          aria-pressed={value === k}
          className={value === k ? 'on' : ''}
          onClick={() => onSelect(k)}
        >
          {options[k]}
        </Button>
      ))}
    </div>
  )
}
export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section data-slot="card" className={cn('panel', className)} {...props} />
}
export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <Progress.Root value={percent} aria-label={label}>
      <Progress.Track className="meter">
        <Progress.Indicator render={<span />} />
      </Progress.Track>
    </Progress.Root>
  )
}
export function PageTitle({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="line">
      <div>
        <h1>{title}</h1>
        <p className="sub">{description}</p>
      </div>
      {children}
    </div>
  )
}
