import { request } from '@/lib/cloud'

export async function changeSession(action: 'login' | 'register' | 'logout', fields: object = {}) {
  await request('auth/' + action, 'POST', fields)
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('bud-session')
    channel.postMessage('changed')
    channel.close()
  }
  // Start with fresh React state, pending drafts and query caches, preserving the current URL.
  window.location.reload()
}
