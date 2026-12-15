import { useEffect, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import {
  BookHeart,
  BookOpen,
  CalendarCheck,
  House,
  LibraryBig,
  MapPin,
  Menu,
  Origami,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  X,
} from 'lucide-react'
import { Settings } from '@/features/settings'
import { useDiary } from '@/lib/diary'
import { labels } from '@/lib/model'
import { Button } from './ui/controls'
import { ScrollArea } from './ui/scroll-area'
import './navigation.css'

const groups = [
  {
    title: '家庭生活',
    items: [
      ['home', '家庭首页', '首页', House],
      ['growth', labels.growth, '成长', BookOpen],
      ['plan', labels.plan, '计划', CalendarCheck],
      ['outing', labels.outing, '周末', MapPin],
    ],
  },
  {
    title: '亲子探索',
    items: [
      ['library', '绘本馆', '绘本', LibraryBig],
      ['drawing', '学画画', '画画', Palette],
      ['origami', '亲子折纸', '折纸', Origami],
      ['bible', '儿童圣经', '圣经', BookHeart],
    ],
  },
] as const

function Sections({ onSelect }: { onSelect?: () => void }) {
  const { page, go } = useDiary()
  return (
    <ScrollArea className="section-scroll" viewportClassName="h-full overscroll-contain">
      <nav aria-label="主导航">
        {groups.map(({ title, items }) => (
          <div className="section-group" key={title} role="group" aria-label={title}>
            <div className="section-label" aria-hidden="true">
              {title}
            </div>
            {items.map(([key, label, short, Icon]) => (
              <Button
                key={key}
                data-go={key}
                aria-label={label}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => {
                  onSelect?.()
                  go(key)
                }}
              >
                <Icon />
                <span className="section-name">{label}</span>
                <span className="section-short">{short}</span>
              </Button>
            ))}
          </div>
        ))}
      </nav>
    </ScrollArea>
  )
}

function Brand() {
  const { go } = useDiary()
  return (
    <Button className="diary-brand" aria-label="小芽时光" onClick={() => go('home')}>
      <img src="/bud.svg" alt="" />
      <span>小芽时光</span>
    </Button>
  )
}

function Family() {
  const { data, open } = useDiary()
  return (
    <Button
      className="diary-family"
      aria-label="家庭设置与迁移"
      onClick={() => open('家庭设置', <Settings />)}
    >
      <span className="family-avatar" />
      <span className="family-name">{data.child.name}的家</span>
      <Settings2 />
    </Button>
  )
}

function MobileBar() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 960px)')
    const close = () => setOpen(false)
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [open])

  return (
    <header className="diary-bar">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger render={<Button className="nav-toggle" aria-label="打开功能栏" />}>
          <Menu />
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="nav-shade" />
          <Dialog.Popup className="diary-drawer">
            <div className="drawer-heading">
              <Dialog.Title>功能栏</Dialog.Title>
              <Dialog.Close render={<Button className="nav-toggle" aria-label="关闭功能栏" />}>
                <X />
              </Dialog.Close>
            </div>
            <Sections onSelect={() => setOpen(false)} />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <Brand />
      <Family />
    </header>
  )
}

export function Navigation() {
  const [compact, setCompact] = useState(false)
  return (
    <>
      <aside className="diary-sidebar" data-compact={compact}>
        <Brand />
        <Sections />
        <Button
          className="sidebar-toggle"
          aria-label={compact ? '展开功能栏' : '收起功能栏'}
          aria-expanded={!compact}
          onClick={() => setCompact(!compact)}
        >
          {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          <span>收起功能栏</span>
        </Button>
        <Family />
      </aside>
      <MobileBar />
    </>
  )
}
