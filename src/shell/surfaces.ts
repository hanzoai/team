/**
 * Core top-level workspace surfaces in Hanzo Team — unified obsidian rail.
 */
import {
  Bot,
  Brain,
  Briefcase,
  Calendar,
  Database,
  Home,
  Inbox,
  Layers,
  Mail,
  MessagesSquare,
  Phone,
  Sparkles,
  SquareCheck,
  Users,
} from '@hanzogui/lucide-icons-2'

import { SECTIONS, sectionAt, type Section } from './sections.ts'

export type Glyph = typeof SquareCheck

export type Surface = {
  id: string
  label: string
  icon: Glyph
  path: string
}

/** One glyph a section: a section added without one does not compile. */
const GLYPHS: Record<Section['id'], Glyph> = {
  home: Home,
  inbox: Inbox,
  mail: Mail,
  chat: MessagesSquare,
  tracker: SquareCheck,
  spaces: Layers,
  databases: Database,
  calendar: Calendar,
  agents: Sparkles,
  calls: Phone,
  crm: Briefcase,
  memory: Brain,
  people: Users,
  bots: Bot,
}

export const SURFACES: readonly Surface[] = SECTIONS.map((s) => ({ ...s, icon: GLYPHS[s.id] }))

export const surfaceAt = (pathname: string): Surface | undefined => {
  const id = sectionAt(pathname)?.id
  return id && SURFACES.find((s) => s.id === id)
}
