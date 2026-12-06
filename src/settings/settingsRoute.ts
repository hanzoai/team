/**
 * Pure deep-link normalization for `/settings/:tab` and `/admin/:tab`.
 */
export type CanonicalSettingsTab =
  | 'general'
  | 'appearance'
  | 'chat'
  | 'voice'
  | 'keybindings'
  | 'models'
  | 'standups'
  | 'devices'
  | 'bridges'
  | 'mcp'
  | 'access'
  | 'about'

export type SettingsTab =
  | CanonicalSettingsTab
  | 'account'
  | 'notifications'
  | 'node'
  | 'ai'

const CANONICAL_SET = new Set<string>([
  'general',
  'appearance',
  'chat',
  'voice',
  'keybindings',
  'models',
  'standups',
  'devices',
  'bridges',
  'mcp',
  'access',
  'about',
])

const ALIAS_MAP: Record<string, CanonicalSettingsTab> = {
  account: 'access',
  admin: 'access',
  billing: 'access',
  members: 'access',
  permissions: 'access',
  security: 'access',
  sharing: 'access',
  team: 'access',
  notifications: 'general',
  preferences: 'general',
  workspace: 'general',
  node: 'mcp',
  integrations: 'bridges',
  connectors: 'bridges',
  ai: 'models',
  agents: 'models',
  providers: 'models',
  theme: 'appearance',
  shortcuts: 'keybindings',
  keys: 'keybindings',
  audio: 'voice',
  office: 'voice',
}

export function resolveSettingsTab(
  param?: string | null,
  fallback: CanonicalSettingsTab = 'general',
): CanonicalSettingsTab {
  if (!param) return fallback
  const key = param.trim().toLowerCase()
  if (CANONICAL_SET.has(key)) return key as CanonicalSettingsTab
  return ALIAS_MAP[key] ?? fallback
}
