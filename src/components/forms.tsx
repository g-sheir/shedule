import type { ReactNode } from 'react'
import { useDiary } from '@/lib/diary'
import { Button } from './ui/controls'

export function Form({
  children,
  submit,
}: {
  children: ReactNode
  submit: (fields: Record<string, string>) => void
}) {
  const { busy } = useDiary()
  return (
    <form
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy)
          submit(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
      }}
    >
      {children}
    </form>
  )
}
export function Actions({
  label,
  children,
  back,
}: {
  label: string
  children?: ReactNode
  back?: () => void
}) {
  const { close, busy } = useDiary()
  return (
    <div className="actions">
      {children}
      <Button variant="secondary" data-act="close" onClick={back ?? close}>
        {back ? '返回阅读' : '取消'}
      </Button>
      <Button disabled={busy} variant="primary" type="submit">
        {label}
      </Button>
    </div>
  )
}
export function DeleteButton({
  title,
  description,
  path,
  rev,
  children,
}: {
  title: string
  description: string
  path: string
  rev: string
  children: ReactNode
}) {
  const { open, close, save } = useDiary()
  return (
    <Button
      variant="remove"
      onClick={() =>
        open(
          title,
          <>
            <p className="note">{description}</p>
            <div className="actions">
              <Button variant="secondary" onClick={close}>
                取消
              </Button>
              <Button
                variant="destructive"
                onClick={() => save(path, { rev }, '已删除', undefined, 'DELETE')}
              >
                确认删除
              </Button>
            </div>
          </>,
        )
      }
    >
      {children}
    </Button>
  )
}
