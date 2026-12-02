/**
 * THE ADDRESS WITHOUT A TRAILING SLASH. The built site has a folder per page
 * (`dist/auth/callback/index.html`, `dist/inbox/index.html`, …), and a static
 * server may answer `/auth/callback` with a 301 to `/auth/callback/`. The app
 * names its pages without the slash (the sign-in callback, the routes, the
 * rail's active marks), so the address is put back to that form before anything
 * reads it.
 */
export function unslashed(pathname: string): string {
  if (pathname.length <= 1 || !pathname.endsWith('/')) return pathname
  return pathname.replace(/\/+$/, '') || '/'
}

/** Rewrites this tab's address to its slash-less form, in place: no load, no history entry. */
export function unslashLocation(): void {
  if (typeof window === 'undefined') return
  const { pathname, search, hash } = window.location
  const bare = unslashed(pathname)
  if (bare === pathname) return
  window.history.replaceState(window.history.state, '', `${bare}${search}${hash}`)
}
