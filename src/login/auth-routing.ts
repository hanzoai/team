/**
 * OAuth & Auth callback route matcher.
 * Covers Web, Android and iOS OAuth / Google Auth callback redirections.
 */
export function isAuthCallbackPath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '')
  return (
    p === '/auth/callback' ||
    p === '/oauth/callback' ||
    p === '/oauth2/callback' ||
    p === '/auth/google/callback' ||
    p === '/login/callback' ||
    p.startsWith('/auth/callback') ||
    p.startsWith('/oauth/callback') ||
    p.startsWith('/oauth2/callback')
  )
}
