import { DatePicker } from '@/components/ui/date-picker'
import { useRef } from 'react'
import { useForm } from '@tanstack/react-form'
import { changeSession } from './auth/actions'
import { useAccount } from './auth/session'
import { Download, Upload, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { useDiary } from '@/lib/diary'
import { today } from '@/lib/utils'
import { prepareImport, restore } from '@/lib/backup'
import { readLegacy, downloadBackup } from '@/lib/cloud'
import { Button, TextField, Input } from '@/components/ui/controls'
import { Form, Actions } from '@/components/forms'

export function Settings() {
  const { data, run, save, open, error } = useDiary()
  const account = useAccount()
  const input = useRef<HTMLInputElement>(null)
  const form = useForm({
    defaultValues: data.child,
    onSubmit: async ({ value }) => {
      if (!value.name.trim()) return error('请填写孩子的昵称。')
      await save('profile', value, '家庭资料已保存')
    },
  })
  function preview(source: unknown) {
    const pending = prepareImport(source, data)
    open('确认导入', <ImportPreview pending={pending} />)
  }
  return (
    <Form submit={() => form.handleSubmit()}>
      <form.Field name="name">
        {(field) => (
          <TextField
            label="孩子的昵称"
            name={field.name}
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
            maxLength={10}
            required
          />
        )}
      </form.Field>
      <form.Field name="birth">
        {(field) => (
          <DatePicker
            label="出生日期（选填）"
            name={field.name}
            max={today()}
            value={field.state.value}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <Button type="submit" variant="primary" size="full" className="mt-5">
        保存资料
      </Button>
      <aside>
        {data.local
          ? '手记和照片保存在本机，与线上账号数据隔离。'
          : '记录和照片保存在私人云端，登录同一账号即可跨设备查看。'}
        照片会压缩，请自行保留原图。旧版迁移仅在确认后开始。
        {data.ai?.text && (
          <p className="mt-2">
            DeepSeek 已启用。只有主动使用 AI 时，才会将相应的文字或所选照片发送给 DeepSeek。
          </p>
        )}
      </aside>
      <Button className="setting" onClick={() => run(async () => preview(await readLegacy()))}>
        <Upload />
        迁移此浏览器中的旧版数据
      </Button>
      <Button className="setting" onClick={() => input.current?.click()}>
        <Upload />从 JSON 备份导入
      </Button>
      <Input
        hidden
        type="file"
        id="backup"
        ref={input}
        accept=".json"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file)
            void run(async () => {
              let source
              try {
                source = JSON.parse(await file.text())
              } catch {
                throw Error('无法读取此备份，请选择从小芽时光导出的 JSON 文件。')
              }
              preview(source)
            })
        }}
      />
      <Button
        className="setting"
        onClick={() =>
          run(async () => {
            await downloadBackup()
            toast.success('已生成备份，请妥善保管文件。')
          })
        }
      >
        <Download />
        下载记录与照片备份
      </Button>
      <Button className="setting" onClick={() => run(() => changeSession('logout'))}>
        <LogOut />退出登录<span className="ml-auto truncate text-sm">{account}</span>
      </Button>
    </Form>
  )
}
function ImportPreview({ pending }: { pending: ReturnType<typeof prepareImport> }) {
  const { run, refresh, close, go } = useDiary()
  return (
    <Form
      submit={() =>
        run(async () => {
          try {
            await restore(pending)
          } catch {
            throw Error('导入中断。请关闭后再次导入，已有内容会自动跳过。')
          } finally {
            await refresh()
          }
          close()
          go('home')
          toast.success('导入完成')
        })
      }
    >
      <p className="note">
        将导入 {pending.items.length} 条记录及关联照片、{pending.books.length} 本绘本、
        {pending.readings.length} 次讲读{pending.child ? '和孩子资料' : ''}
        。已有内容和旧版原件都会保留。
      </p>
      <Actions label="确认导入" />
    </Form>
  )
}
