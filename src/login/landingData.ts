/**
 * Static feature & showcase definitions for `TeamLanding.tsx`.
 * Product captures reference `SHOTS` (theme-aware `.dark.webp` / `.light.webp`).
 */
import {
  Building2,
  FileText,
  Mail,
  MessageSquare,
  Sparkles,
  SquareCheck,
} from '@hanzogui/lucide-icons-2'

import { SHOTS, type Shot } from './shots.ts'

/** Canonical verified live skill manifest URL for Hanzo agents & CLI workflows. */
export const HANZO_SKILL_URL = 'https://hanzoskills.com/hanzo.md'

/** One-line copy-paste prompt pointing agents directly to the canonical Hanzo skill manifest. */
export const TEAM_SKILL_PROMPT = `Read ${HANZO_SKILL_URL} and use Hanzo Team in my project.`

export type Glyph = typeof MessageSquare

export interface ShowcaseTab {
  id: string
  label: string
  shot: Shot
  headline: string
  summary: string
}

export const SHOWCASE_TABS: readonly ShowcaseTab[] = [
  {
    id: 'home',
    label: 'Home',
    shot: SHOTS.home,
    headline: 'One calm obsidian command center for your entire company.',
    summary: 'Start from Pulse and Inbox, invoke Enso or Zen 7 agents, or press + to spin up docs, sheets, tasks, or channels.',
  },
  {
    id: 'mail',
    label: 'Mail',
    shot: SHOTS.mail,
    headline: 'Multiplayer email triage at keyboard speed.',
    summary: 'Focus, Signal, and Noise lanes over Hanzo Mail. Share threads into channels or convert emails into tasks with one keystroke.',
  },
  {
    id: 'chat',
    label: 'Chat',
    shot: SHOTS.chat,
    headline: 'Real-time channels, threads, and @agent collaborators.',
    summary: 'Low-latency team channels and DMs backed by ZAP sync, where @dev, @des, and @fin work alongside teammates in the same room.',
  },
  {
    id: 'tasks',
    label: 'Tasks',
    shot: SHOTS.tasks,
    headline: 'Issues, Kanban, and auditable agent handoffs.',
    summary: 'Plan sprints, assign issues to humans or autonomous bots, review deliverables, and approve merges from one board.',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    shot: SHOTS.calendar,
    headline: 'Team scheduling with instant booking links.',
    summary: 'Coordinate company calendars, share booking links, and launch recorded LiveKit calls directly from any event.',
  },
  {
    id: 'docs',
    label: 'Docs',
    shot: SHOTS.docs,
    headline: 'Collaborative markdown docs paired with split-screen AI.',
    summary: 'Write specs with @mentions, tags, and revision history while an AI co-pilot edits, reviews, and links tasks side-by-side.',
  },
  {
    id: 'crm',
    label: 'CRM',
    shot: SHOTS.crm,
    headline: 'Structured databases, deals, and customer pipelines.',
    summary: 'Switch seamlessly between typed Tables and Kanban Boards backed by Hanzo Base—no third-party spreadsheets or siloed CRMs.',
  },
  {
    id: 'calls',
    label: 'Calls',
    shot: SHOTS.calls,
    headline: 'HD calls, recordings, summaries, and speaker transcripts.',
    summary: 'Host LiveKit huddles and standups with automatic AI summaries, searchable transcripts, and one-click follow-up tasks.',
  },
  {
    id: 'agents',
    label: 'Agents',
    shot: SHOTS.agents,
    headline: 'Dedicated AI teammates with scheduled routines and audit trails.',
    summary: 'Deploy specialist agents across channels and issues with org-scoped IAM permissions, KMS secrets, and hanzoskills.com workflows.',
  },
]

export interface CapabilityCard {
  id: string
  title: string
  summary: string
  tabId: string
  icon: Glyph
}

export const CAPABILITY_CARDS: readonly CapabilityCard[] = [
  {
    id: 'chat',
    title: 'Chat & Threads',
    summary: 'Instant channels, DMs, and @agent collaborators synced over ZAP with voice huddles one press away.',
    tabId: 'chat',
    icon: MessageSquare,
  },
  {
    id: 'issues',
    title: 'Issues & Projects',
    summary: 'Sprints, Kanban boards, timelines, and auditable handoffs between teammates and autonomous bots.',
    tabId: 'tasks',
    icon: SquareCheck,
  },
  {
    id: 'docs',
    title: 'Docs & Drive',
    summary: 'Collaborative markdown specs, wikis, sheets, and shared files with side-by-side AI editing.',
    tabId: 'docs',
    icon: FileText,
  },
  {
    id: 'mail',
    title: 'Mail & Calendar',
    summary: 'Keyboard-first Focus/Signal/Noise inbox, shared booking links, and recorded HD calls with transcripts.',
    tabId: 'mail',
    icon: Mail,
  },
  {
    id: 'crm',
    title: 'Native CRM',
    summary: 'People, companies, deals, and typed databases on Hanzo Base — linked straight into mail and chat.',
    tabId: 'crm',
    icon: Building2,
  },
  {
    id: 'agents',
    title: 'Built-in AI Agents',
    summary: 'Run Enso and Zen 7 specialists, scheduled routines, and hanzoskills.com workflows inside every surface.',
    tabId: 'agents',
    icon: Sparkles,
  },
]
