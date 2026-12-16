export function checkSession(response) {
  if (response.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('bud-session-expired'))
  }
}

// Only ephemeral view state lives in this page. Every acknowledged change comes from the API.
export async function request(path, method = 'GET', data) {
  let response
  try {
    response = await fetch('/api/' + path, {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      headers: data ? { 'Content-Type': 'application/json', 'X-Bud-Request': '1' } : {},
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(60000),
    })
  } catch {
    throw new Error('连接失败，请检查网络和登录状态，刷新核对后重试。')
  }
  if (!path.startsWith('auth/')) checkSession(response)
  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('服务响应异常，请重新登录或稍后重试。')
  }
  if (!response.ok) throw new Error(result.error || '请求失败，请稍后重试。')
  return result
}
export async function readLegacy() {
  // Opening a missing version would create a database. Abort that upgrade, even on older browsers.
  if (!window.indexedDB) throw new Error('此浏览器无法读取旧版数据，可以改用 JSON 备份。')
  const name = 'bud-diary-v1'
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === name))
    return null
  return new Promise((resolve, reject) => {
    const op = indexedDB.open(name)
    op.onupgradeneeded = () => {
      op.transaction.abort()
      resolve(null)
    }
    op.onerror = () => reject(new Error('无法读取旧版数据，请从备份导入。'))
    op.onsuccess = () => {
      const db = op.result
      try {
        const reader = db.transaction('data', 'readonly').objectStore('data').get(1)
        reader.onsuccess = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('读取旧版记录失败。'))
      } catch {
        resolve(null)
      } finally {
        db.close()
      }
    }
  })
}
export async function downloadBackup() {
  const data = await request('diary')
  for (const item of data.items) {
    for (let i = 0; i < item.photos.length; i++) {
      const url = item.photos[i]
      if (typeof url === 'number') continue
      const photo = await fetch(url, { cache: 'no-store', redirect: 'error' })
      if (!photo.ok || photo.headers.get('Content-Type') !== 'image/jpeg')
        throw new Error('照片下载失败，本次未导出备份，请重试。')
      const file = await photo.blob()
      item.photos[i] = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('读取照片失败。'))
        reader.readAsDataURL(file)
      })
    }
  }
  const link = document.createElement('a')
  link.download = '小芽时光-' + new Date().toISOString().slice(0, 10) + '.json'
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify({ ...data, version: 1 })], { type: 'application/json' }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export async function resize(file) {
  const url = URL.createObjectURL(file),
    img = new Image()
  img.src = url
  try {
    await img.decode()
    let scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)),
      c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * scale))
    c.height = Math.max(1, Math.round(img.naturalHeight * scale))
    let ctx = c.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}
