import assert from 'node:assert/strict'
import worker from '../server/index.js'

export const family = () => ({ username: '测试家庭', password: crypto.randomUUID() })

export function gatewayCookies(env) {
  const cookies = new Map()
  return async (user) => {
    if (!user) return ''
    if (!cookies.has(user)) {
      const res = await worker.fetch(
        new Request('https://example.org/api/auth/login', {
          method: 'POST',
          headers: {
            'oai-authenticated-user-id': user,
            'Content-Type': 'application/json',
            'X-Bud-Request': '1',
            Origin: 'https://example.org',
          },
          body: '{}',
        }),
        env,
      )
      assert.equal(res.status, 200)
      const value = res.headers.get('set-cookie')
      assert.match(value, /__Host-bud_session=.*; Secure/)
      cookies.set(user, value.split(';')[0])
    }
    return cookies.get(user)
  }
}
