import { Problem, requireThat } from '../validation.js'

export function capabilities(env) {
  const enabled = !!env.DEEPSEEK_API_KEY?.trim()
  return { text: enabled, storyboard: enabled, speech: enabled }
}

function failure(status) {
  if (status === 401 || status === 403)
    return new Problem(503, '请检查服务端的 DeepSeek 密钥和权限。')
  if (status === 402) return new Problem(503, 'DeepSeek 余额不足，请检查账户余额。')
  if (status === 429) return new Problem(429, 'DeepSeek 当前请求较多，请稍后再试。')
  if (status === 400 || status === 422)
    return new Problem(502, 'DeepSeek 未接受请求，请检查内容或模型设置。')
  return new Problem(502, 'DeepSeek 暂时不可用，请稍后再试。')
}

// The endpoint is fixed. User input can never change the destination of the key.
async function invoke(env, path, body, decode) {
  const key = env.DEEPSEEK_API_KEY?.trim()
  requireThat(key, '尚未配置 DeepSeek，可继续使用本地功能。', 503)
  const configured = Number(env.AI_DAILY_LIMIT)
  const limit = Number.isSafeInteger(configured) && configured > 0 ? configured : 60
  const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  requireThat(await env.store.reserveAi(day, limit), '今天的 AI 调用已达上限，明天再试吧。', 429)
  const timeout = AbortSignal.timeout(50000)
  const signal = env.signal ? AbortSignal.any([timeout, env.signal]) : timeout
  try {
    const res = await fetch('https://api.deepseek.com' + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal,
    })
    if (!res.ok) {
      await res.body?.cancel()
      throw failure(res.status)
    }
    return await decode(res)
  } catch (error) {
    if (error instanceof Problem) throw error
    if (signal.aborted) throw new Problem(504, 'AI 请求已取消或超时，请稍后再试。')
    throw new Problem(502, '无法读取 DeepSeek 的响应，请检查网络后重试。')
  }
}

export function completion(env) {
  return ({ system, prompt }) =>
    invoke(
      env,
      '/chat/completions',
      {
        model: Array.isArray(prompt)
          ? 'deepseek-flash'
          : env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        thinking: { type: 'disabled' },
        max_tokens: 3000,
        stream: false,
      },
      async (res) => {
        const result = await res.json()
        const choice = result?.choices?.[0]
        const content = choice?.message?.content
        requireThat(
          choice?.finish_reason === 'stop' &&
            typeof content === 'string' &&
            content.trim() &&
            content.length <= 32768,
          'AI 返回内容不完整，请重试。',
          502,
        )
        return content
      },
    )
}

export async function speech(env, id, { rev, index }) {
  const book = await env.store.getBook(id)
  requireThat(book?.story, '找不到这本绘本。', 404)
  requireThat(rev === book.rev, '绘本已更新，请刷新后再试。', 409)
  requireThat(
    Number.isInteger(index) && index >= 0 && index < book.story.pages.length,
    '页码无效。',
  )
  return invoke(
    env,
    '/v1/tools/tts',
    {
      text: book.story.pages[index].copy,
      voice_id: 'stella',
      format: 'wav',
      filter_markdown: false,
    },
    async (res) => {
      requireThat(
        res.headers.get('content-type')?.split(';')[0] === 'audio/wav',
        '语音合成失败，请稍后再试。',
        502,
      )
      const bytes = new Uint8Array(await res.arrayBuffer())
      const prefix = new TextDecoder().decode(bytes.subarray(0, 12))
      requireThat(
        bytes.length > 44 && prefix.startsWith('RIFF') && prefix.endsWith('WAVE'),
        '语音合成失败，请稍后再试。',
        502,
      )
      return bytes
    },
  )
}
