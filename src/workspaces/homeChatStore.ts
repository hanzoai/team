/**
 * Home AI conversations store — persisted to native Go `/v1/kv/team/home-chats`
 * and backed by live `/v1/chat/completions` on `api.hanzo.ai`.
 *
 * Zero seeded/fake conversations: starts empty and stores only real user prompts
 * and live model/workspace responses.
 */
import { useSyncExternalStore } from 'react'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'

export interface HomeChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export interface HomeConversation {
  id: string
  title: string
  model: string
  messages: HomeChatMessage[]
  updatedAt: number
}

interface HomeChatsState {
  conversations: HomeConversation[]
  activeId: string | null
  loadedOrg: string | null
  busy: boolean
  error: string | null
}

let state: HomeChatsState = {
  conversations: [],
  activeId: null,
  loadedOrg: null,
  busy: false,
  error: null,
}

const listeners = new Set<() => void>()
function emit() {
  for (const fn of listeners) fn()
}

function kvPath() {
  return v1('/v1/kv/team/home-chats')
}

export async function hydrateHomeChats(force = false) {
  if (!force && state.loadedOrg === 'loaded') return
  state = { ...state, loadedOrg: 'loaded' }
  try {
    const raw = (await call(kvPath(), { headers: { Accept: 'application/json' } })) as {
      value?: unknown
      conversations?: HomeConversation[]
    } | null
    const val = raw?.value && typeof raw.value === 'string' ? JSON.parse(raw.value) : raw?.value ?? raw
    const list = Array.isArray(val?.conversations) ? (val.conversations as HomeConversation[]) : Array.isArray(val) ? (val as HomeConversation[]) : []
    state = { ...state, conversations: list }
    emit()
  } catch {
    /* keep current state */
  }
}

async function persistHomeChats(conversations: HomeConversation[]) {
  try {
    await call(kvPath(), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: { conversations: conversations.slice(0, 40) } }),
    })
  } catch {
    /* non-fatal */
  }
}

export function selectHomeConversation(id: string | null) {
  state = { ...state, activeId: id, error: null }
  emit()
}

function summarizeTitle(prompt: string): string {
  const clean = prompt.trim().replace(/\s+/g, ' ')
  if (clean.length <= 44) return clean
  return `${clean.slice(0, 41).trimEnd()}…`
}

export async function sendHomePrompt(
  prompt: string,
  opts: {
    model: string
    contextSummary: string
    conversationId?: string | null
  },
): Promise<HomeConversation | null> {
  const clean = prompt.trim()
  if (!clean || state.busy) return null

  const now = Date.now()
  const existing = opts.conversationId
    ? state.conversations.find((c) => c.id === opts.conversationId) ?? null
    : null

  const userMsg: HomeChatMessage = {
    id: `msg-${now.toString(36)}-u`,
    role: 'user',
    content: clean,
    createdAt: now,
  }

  let conv: HomeConversation
  if (existing) {
    conv = {
      ...existing,
      model: opts.model,
      messages: [...existing.messages, userMsg],
      updatedAt: now,
    }
    state = {
      ...state,
      conversations: [conv, ...state.conversations.filter((c) => c.id !== conv.id)],
      activeId: conv.id,
      busy: true,
      error: null,
    }
  } else {
    conv = {
      id: `ai-${now.toString(36)}`,
      title: summarizeTitle(clean),
      model: opts.model,
      messages: [userMsg],
      updatedAt: now,
    }
    state = {
      ...state,
      conversations: [conv, ...state.conversations],
      activeId: conv.id,
      busy: true,
      error: null,
    }
  }
  emit()

  try {
    const apiMessages = [
      {
        role: 'system',
        content: `You are Hanzo AI inside Hanzo Team. Answer concisely with clear markdown bullets when summarizing workspace activity. Live workspace context:\n${opts.contextSummary}`,
      },
      ...conv.messages.map((m) => ({ role: m.role, content: m.content })),
    ]

    const data = (await call(v1('/v1/chat/completions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model === 'enso' ? 'zen4' : opts.model,
        messages: apiMessages,
        stream: false,
      }),
    })) as {
      choices?: Array<{ message?: { content?: string } }>
      content?: string
      reply?: string
    } | null
    const reply =
      data?.choices?.[0]?.message?.content?.trim() ||
      data?.content?.trim() ||
      data?.reply?.trim() ||
      ''
    if (!reply) throw new Error('Hanzo AI returned an empty response.')

    const assistantMsg: HomeChatMessage = {
      id: `msg-${Date.now().toString(36)}-a`,
      role: 'assistant',
      content: reply,
      createdAt: Date.now(),
    }
    const updated: HomeConversation = {
      ...conv,
      messages: [...conv.messages, assistantMsg],
      updatedAt: Date.now(),
    }
    const nextList = [updated, ...state.conversations.filter((c) => c.id !== updated.id)]
    state = { ...state, conversations: nextList, activeId: updated.id, busy: false, error: null }
    emit()
    void persistHomeChats(nextList)
    return updated
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach Hanzo AI right now.'
    state = { ...state, busy: false, error: msg }
    emit()
    void persistHomeChats(state.conversations)
    return conv
  }
}

export function deleteHomeConversation(id: string) {
  const nextList = state.conversations.filter((c) => c.id !== id)
  state = {
    ...state,
    conversations: nextList,
    activeId: state.activeId === id ? null : state.activeId,
  }
  emit()
  void persistHomeChats(nextList)
}

export function useHomeChats() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}
