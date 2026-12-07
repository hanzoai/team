/**
 * Static feature & showcase definitions for `TeamLanding.tsx`.
 */

/** Canonical verified live skill manifest URL for Hanzo agents & CLI workflows. */
export const HANZO_SKILL_URL = 'https://hanzoskills.com/hanzo.md'

/** One-line copy-paste prompt pointing agents directly to the canonical Hanzo skill manifest. */
export const TEAM_SKILL_PROMPT = `Read ${HANZO_SKILL_URL} and use Hanzo Team in my project.`
import {
  AtSign,
  Building2,
  Calendar,
  ClipboardList,
  Code2,
  Database,
  DollarSign,
  FileText,
  Folder,
  GitBranch,
  Home,
  Lock,
  Mail,
  MessageSquare,
  Network,
  Phone,
  Search,
  Sparkles,
  SquareCheck,
  Table,
  Tag,
  Zap,
} from '@hanzogui/lucide-icons-2'

export type Glyph = typeof Home

export interface ShowcaseTab {
  id: string
  label: string
  screenshot: string
  headline: string
  summary: string
}

export const SHOWCASE_TABS: readonly ShowcaseTab[] = [
  {
    id: 'home',
    label: 'Home',
    screenshot: '/landing/home.png',
    headline: 'One calm obsidian command center for your entire company.',
    summary: 'Start from an uncluttered prompt bar, invoke Enso & Zen7 agents, or press + to spin up docs, sheets, designs, tasks, or channels.',
  },
  {
    id: 'agents',
    label: 'Agents',
    screenshot: '/landing/agents.png',
    headline: 'Autonomous bots built natively into every channel, board, and call.',
    summary: 'Every model. Every agent. Every human. Summon @dev, @des, @ops, and 24 autonomous bots with full computer, browser, terminal, and MCP tools right inside Hanzo Team.',
  },
  {
    id: 'mail',
    label: 'Mail',
    screenshot: '/landing/mail.png',
    headline: 'Multiplayer email triage at keyboard speed.',
    summary: 'Focus, Signal, and Noise lanes over Hanzo Mail (/v1/mail). Share threads into channels or convert emails into tasks with one keystroke.',
  },
  {
    id: 'chat',
    label: 'Chat',
    screenshot: '/landing/chat.png',
    headline: 'Real-time channels, threads, and @agent collaborators.',
    summary: 'Low-latency team channels and DMs backed by ZAP sync, where @dev, @des, and @fin work alongside teammates in the same room.',
  },
  {
    id: 'tasks',
    label: 'Tasks',
    screenshot: '/landing/tasks.png',
    headline: 'Issues, Kanban, and auditable agent handoffs.',
    summary: 'Plan sprints, assign issues to humans or autonomous bots, review deliverables, and approve merges from one board.',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    screenshot: '/landing/calendar.png',
    headline: 'Team scheduling with instant booking links.',
    summary: 'Coordinate company calendars, share booking links, and launch recorded LiveKit calls directly from any event.',
  },
  {
    id: 'docs',
    label: 'Docs',
    screenshot: '/landing/docs.png',
    headline: 'Collaborative markdown docs paired with split-screen AI.',
    summary: 'Write specs with @mentions, tags, and revision history while an AI co-pilot edits, reviews, and links tasks side-by-side.',
  },
  {
    id: 'crm',
    label: 'CRM',
    screenshot: '/landing/crm.png',
    headline: 'Structured databases, deals, and customer pipelines.',
    summary: 'Switch seamlessly between typed Tables and Kanban Boards backed by Hanzo Base—no third-party spreadsheets or siloed CRMs.',
  },
  {
    id: 'calls',
    label: 'Calls',
    screenshot: '/landing/calls.png',
    headline: 'HD calls, recordings, summaries, and speaker transcripts.',
    summary: 'Host LiveKit huddles and standups with automatic AI summaries, searchable transcripts, and one-click follow-up tasks.',
  },
]

export interface NavFeature {
  id: string
  label: string
  icon: Glyph
  showcaseId?: string
  screenshot?: string
  summary: string
}

export const TOP_FEATURES: readonly NavFeature[] = [
  { id: 'mail', label: 'Email', icon: Mail, showcaseId: 'mail', summary: 'Keyboard-first unified inbox with Focus/Signal/Noise triage and channel sharing.' },
  { id: 'tasks', label: 'Tasks', icon: SquareCheck, showcaseId: 'tasks', summary: 'Kanban, list, and timeline issue tracking with auditable AI agent handoffs.' },
  { id: 'chat', label: 'Chat', icon: MessageSquare, showcaseId: 'chat', summary: 'Fast channels, threads, voice huddles, and direct messages with teammates and bots.' },
  { id: 'docs', label: 'Docs', icon: FileText, showcaseId: 'docs', summary: 'Collaborative markdown docs with tags, @links, version history, and side-by-side AI.' },
  { id: 'calls', label: 'Calls', icon: Phone, showcaseId: 'calls', summary: 'LiveKit calls, recordings, AI summaries, and speaker-labeled transcripts.' },
  { id: 'crm', label: 'CRM', icon: Building2, showcaseId: 'crm', summary: 'People, companies, and deals unified with your email, chat, and billing.' },
  { id: 'agents', label: 'Agents', icon: Sparkles, showcaseId: 'agents', screenshot: '/landing/agents.png', summary: 'Built-in autonomous specialists, scheduled routines, and hanzoskills.com workflows across every channel.' },
  { id: 'databases', label: 'Databases', icon: Database, showcaseId: 'crm', summary: 'Typed Table and Board views powered natively by Hanzo Base.' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, showcaseId: 'calendar', summary: 'Team week schedule, booking links, and one-click call launch.' },
  { id: 'coding', label: 'Coding', icon: GitBranch, showcaseId: 'home', summary: 'Dispatch multi-file refactors and PR reviews directly to Zen6 Coder from any thread.' },
]

export const MAIN_BENEFITS: readonly NavFeature[] = [
  { id: 'save-money', label: 'Save money', icon: DollarSign, showcaseId: 'home', summary: 'Included with paid Hanzo plans from $15/mo (unified Team bundles from $20/seat/mo) with unlimited agents on shared compute across App, Bot, Team & IDE.' },
  { id: 'graph-db', label: 'Graph DB', icon: AtSign, showcaseId: 'docs', summary: 'Every @mention links people, channels, docs, tasks, and deals in one unified workspace graph.' },
  { id: 'autotagging', label: 'Autotagging', icon: Tag, showcaseId: 'mail', summary: 'Automatic lane classification and smart tags keep mail, docs, and tasks organized without manual rules.' },
  { id: 'permissions', label: 'Permissions', icon: Lock, showcaseId: 'crm', summary: 'Organization-scoped RBAC backed by Hanzo IAM (hanzo.ai) SSO and KMS secret isolation.' },
  { id: 'event-system', label: 'Event system', icon: Zap, screenshot: '/landing/agents.png', summary: 'Real-time ZAP event bus triggers agent routines, notifications, and cross-surface updates in milliseconds.' },
  { id: 'omnisearch', label: 'Omnisearch', icon: Search, showcaseId: 'home', summary: 'Instant Cmd+K / Search mode across every document, channel, design, sheet, email, and task.' },
]

export const MORE_FEATURES: readonly NavFeature[] = [
  { id: 'drive', label: 'Drive', icon: Folder, screenshot: '/landing/design.png', summary: 'Unified folders and creative studio for .fig designs, .psd comps, and .ai vector files.' },
  { id: 'sheets', label: 'Sheets', icon: Table, screenshot: '/landing/sheets.png', summary: 'Formula-enabled spreadsheets (=SUM, =AVG, arithmetic) with one-click CSV export.' },
  { id: 'forms', label: 'Forms', icon: ClipboardList, showcaseId: 'crm', summary: 'Interactive intake forms that stream submissions straight into Hanzo Base tables.' },
  { id: 'canvas', label: 'Canvas', icon: Network, screenshot: '/landing/canvas.png', summary: 'Spatial 2D whiteboard connecting live docs, channels, tasks, and sticky notes.' },
  { id: 'snippets', label: 'Snippets', icon: Code2, showcaseId: 'docs', summary: 'Reusable markdown templates, checklists, and canned replies accessible from the + trigger.' },
]

export const ALL_NAV_ITEMS: readonly NavFeature[] = [...TOP_FEATURES, ...MAIN_BENEFITS, ...MORE_FEATURES]
