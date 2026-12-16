import { useState, type FormEvent } from 'react'
import { Form } from '@base-ui/react/form'
import { Checkbox } from '@base-ui/react/checkbox'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Button, Input } from '@/components/ui/controls'
import type { Session } from './session'
import { changeSession } from './actions'
import './login.css'

function PasswordField({ confirm = false, register }: { confirm?: boolean; register: boolean }) {
  const [show, setShow] = useState(false)
  const label = confirm ? '确认密码' : '密码'
  const id = confirm ? 'confirm' : 'password'
  return (
    <div className="login-field">
      <label htmlFor={id}>{label}</label>
      <div>
        <LockKeyhole />
        <Input
          id={id}
          name={id}
          type={show ? 'text' : 'password'}
          placeholder={
            confirm ? '再输入一次密码' : register ? '至少 12 个字符，可使用短语' : '请输入密码'
          }
          autoComplete={register ? 'new-password' : 'current-password'}
          maxLength={128}
          required
        />
        <Button
          className="reveal-password"
          aria-label={(show ? '隐藏' : '显示') + label}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </div>
  )
}

export function Login({ session }: { session: Session }) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const local = session.mode === 'local'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password') ?? '')
    if (register && password.trim().length < 12)
      return setError('密码至少需要 12 个字符，可以使用一段好记的短语。')
    if (register && password !== fields.get('confirm'))
      return setError('两次输入的密码不一致，请再确认一下。')
    setBusy(true)
    setError('')
    try {
      await changeSession(register ? 'register' : 'login', {
        username: fields.get('username'),
        password,
        remember: fields.has('remember'),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : '暂时无法登录，请稍后再试。')
      setBusy(false)
    }
  }

  return (
    <main className="login-page" data-register={register}>
      <section className="login-book" aria-label="小芽时光">
        <div className="login-art">
          <img src="/family-journal.webp" alt="树荫下，妈妈和孩子一起翻看成长画册" />
          <p>把长大的故事，慢慢写下来。</p>
        </div>
        <div className="login-content">
          <div className="login-brand">
            <img src="/bud.svg" alt="" />
            小芽时光
          </div>
          <h1>{register ? '创建家庭账号' : '欢迎回家'}</h1>
          <p className="login-intro">
            {register
              ? session.first
                ? '这是本机的第一个账号，创建后会保留并关联本机已有的家庭记录和照片。'
                : '新账号会拥有一本独立的家庭手记。'
              : local
                ? '登录后，继续记录孩子的成长。'
                : '使用当前站点已验证的账号打开家庭手记。'}
          </p>
          <Form key={String(register)} method="post" onSubmit={submit} aria-busy={busy}>
            {local && (
              <>
                <div className="login-field">
                  <label htmlFor="username">家庭账号</label>
                  <div>
                    <UserRound />
                    <Input
                      id="username"
                      name="username"
                      placeholder={register ? '2 至 32 个字，支持中文' : '请输入家庭账号'}
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      maxLength={32}
                    />
                  </div>
                </div>
                <PasswordField register={register} />
                {register && <PasswordField register confirm />}
              </>
            )}
            <label className="login-remember">
              <Checkbox.Root name="remember" className="login-check">
                <Checkbox.Indicator>
                  <Check />
                </Checkbox.Indicator>
              </Checkbox.Root>
              在此设备上保持登录 7 天
            </label>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            <Button variant="primary" type="submit" className="login-submit" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="motion-safe:animate-spin" />
                  请稍候…
                </>
              ) : (
                <>
                  {register ? '创建并登录' : local ? '登录' : '使用站点账号登录'}
                  <ArrowRight />
                </>
              )}
            </Button>
            {local && (
              <div className="login-switch">
                {register ? '已有账号？' : '第一次来？'}
                <Button
                  disabled={busy}
                  onClick={() => {
                    setRegister(!register)
                    setError('')
                  }}
                >
                  {register ? '返回登录' : '创建家庭账号'}
                </Button>
              </div>
            )}
          </Form>
          <p className="login-note">
            <ShieldCheck />
            {local ? '本机模式 · 家庭记录保存在这台电脑上' : '私人站点 · 家庭记录按账号隔离'}
          </p>
        </div>
      </section>
    </main>
  )
}
