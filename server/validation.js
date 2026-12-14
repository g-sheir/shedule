class Problem extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function requireThat(ok, message = '数据格式不正确', status = 400) {
  if (!ok) throw new Problem(status, message)
}
const text = (val, max, mandatory = false) => {
  requireThat(
    typeof val === 'string' && val.length <= max && (!mandatory || val.trim()),
    '文字为空或过长',
  )
  return val.trim()
}

export { Problem, requireThat, text }
