/**
 * What the signed-out landing says, and only what the code proves.
 * Every line below names a surface that ships in `src/workspaces` or `src/crm`.
 */
import {
  Calendar,
  FileText,
  Keyboard,
  Mail,
  MessagesSquare,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  SquareCheck,
  Users,
} from '@hanzogui/lucide-icons-2'

/** Canonical verified live skill manifest URL for Hanzo agents & CLI workflows. */
export const HANZO_SKILL_URL = 'https://hanzoskills.com/hanzo.md'

export type Glyph = typeof Mail

/** A product picture. `demo` marks a shot whose rows are sample data. */
export type Shot = { src: string; alt: string; demo: boolean }

const shot = (name: string, alt: string, demo = true): Shot => ({ src: `/landing/${name}.png`, alt, demo })

export const SHOTS = {
  home: shot('home', 'The Team home: one prompt bar over an empty workspace', false),
  chat: shot('chat', 'A Team channel with people and agents'),
  mail: shot('mail', 'The Team mail view'),
  tasks: shot('tasks', 'The Team task board'),
  docs: shot('docs', 'A Team doc'),
  calendar: shot('calendar', 'The Team calendar'),
  calls: shot('calls', 'The Team calls view'),
  agents: shot('agents', 'The Team agents and routines view'),
  crm: shot('crm', 'The Team CRM'),
  sheets: shot('sheets', 'A Team spreadsheet'),
  canvas: shot('canvas', 'The Team canvas'),
} as const

export type Fact = { icon: Glyph; name: string; line: string }

/** Screen 3. */
export const MAIL_FACTS: readonly Fact[] = [
  { icon: Mail, name: 'Focus, Signal, Noise', line: 'Three views of one inbox.' },
  { icon: Keyboard, name: 'Keyboard triage', line: 'Archive and star without the mouse.' },
]

/** Screen 4: what you do, and the screen that shows it. */
export const DOINGS = [
  { say: 'Move a task across the board.', shot: SHOTS.tasks },
  { say: 'Write a doc and @link it.', shot: SHOTS.docs },
  { say: 'Share a booking link.', shot: SHOTS.calendar },
  { say: 'Start a call.', shot: SHOTS.calls },
] as const

/** Screen 7. */
export const ACCOUNT_FACTS: readonly Fact[] = [
  { icon: ShieldCheck, name: 'Hanzo ID', line: 'Sign in once with Hanzo IAM.' },
  { icon: Users, name: 'Four roles', line: 'Owner, admin, member or guest.' },
]

/** Screen 8: one line each. */
export const GRID: readonly Fact[] = [
  { icon: MessagesSquare, name: 'Chat', line: 'Channels, threads and direct messages.' },
  { icon: SquareCheck, name: 'Tasks', line: 'Board, list and timeline.' },
  { icon: Mail, name: 'Mail', line: 'Focus, Signal and Noise.' },
  { icon: FileText, name: 'Docs', line: 'Markdown, @links and revisions.' },
  { icon: Calendar, name: 'Calendar', line: 'Events and a booking link.' },
  { icon: Phone, name: 'Calls', line: 'LiveKit huddles and recordings.' },
  { icon: Sparkles, name: 'Agents', line: 'Routines, templates and connectors.' },
  { icon: Search, name: 'Search', line: '⌘K jumps to channels, bots and docs.' },
]

