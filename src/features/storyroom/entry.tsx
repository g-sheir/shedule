import { Dialog } from '@base-ui/react/dialog'
import { lazy, Suspense, useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { title } from './story'
import './room.css'

const Room = lazy(() => import('./room'))

export function StoryEntry() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button className="star-entry" />}>
        <span>
          <span className="star-kicker">
            <Sparkles /> 小芽故事馆
          </span>
          <strong>{title}</strong>
          <span className="star-link">
            进入互动书架 <ArrowRight />
          </span>
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup className="star-room">
          <Dialog.Title className="sr-only">小芽故事馆 · {title}</Dialog.Title>
          <Suspense
            fallback={<Dialog.Close render={<Button />}>正在打开故事馆 · 返回绘本馆</Dialog.Close>}
          >
            {open && <Room />}
          </Suspense>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
