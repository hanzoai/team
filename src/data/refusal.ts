/**
 * A refused call, as words a person can read. The transactor answers an error
 * as a string or as an object (`{message, code}`, or a platform Status with the
 * message under `params`); `String()` of the object is "[object Object]".
 */
export const planeError = (raw: unknown): Error => {
  if (typeof raw === 'string') return new Error(raw)
  if (raw && typeof raw === 'object') {
    const o = raw as { message?: unknown; code?: unknown; params?: { message?: unknown } }
    const text =
      typeof o.message === 'string' && o.message
        ? o.message
        : typeof o.params?.message === 'string'
          ? o.params.message
          : ''
    const code = typeof o.code === 'string' || typeof o.code === 'number' ? String(o.code) : ''
    if (text && code) return new Error(`${text} (${code})`)
    if (text || code) return new Error(text || code)
    return new Error(JSON.stringify(raw))
  }
  return new Error(String(raw))
}
