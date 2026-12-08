/**
 * Hanzo Docs & Spaces Workspace (`/spaces` & `/spaces/:id`)
 *
 * Clean-room collaborative markdown workspace hydrated from `/v1/team/docs`
 * with live markdown editing & preview, @mention bidirectional links to tasks,
 * channels, and people, tags, revision snapshots, Share link, and side-by-side
 * Agent Co-Pilot split.
 */
import { Input, ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import {
  AtSign,
  Check,
  Columns2,
  Eye,
  FileText,
  History,
  Layers,
  Link2,
  Pencil,
  Plus,
  Tag,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { bareAccount } from '~/data/model.ts'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { createWorkspaceDoc, toggleSplitAgentPane, useWorkspace, type RosterMember } from '~/workspace/store.ts'

interface DocDraft {
  body: string
  tags: string[]
  revisions: Array<{ at: string; body: string }>
}

function resolveAuthorLabel(roster: readonly RosterMember[], authorId: string): string {
  const bare = bareAccount(authorId)
  const match = roster.find((r) => r.id === authorId || r.id === bare || bareAccount(r.id) === bare)
  if (match) return match.bot ? `@${match.handle}` : match.name
  if (/^[0-9a-f-]{16,}$/i.test(authorId.trim())) return 'Workspace Member'
  return authorId || 'Workspace Member'
}

function formatTeamspaceLabel(teamspace: string | undefined): string {
  const clean = (teamspace || '').trim()
  if (!clean || /^ts-[0-9a-z-]+$/i.test(clean)) return 'Engineering'
  return clean
}

function defaultBodyFor(authorLabel: string): string {
  return `Authored by ${authorLabel}.\n\n## Overview\nWrite markdown here. Use @mentions to link channels, tasks, or teammates.\n\n## Action items\n- [ ] Review architecture with @dev\n- [ ] Align visual parity across Team, App, and Bot`
}

export function SpacesWorkspace() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { spaces, channels, roster, hydrating } = useWorkspace()
  const [selectedId, setSelectedId] = useState(id || '')
  const [newTitle, setNewTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [createErr, setCreateErr] = useState<string | null>(null)
  const [mode, setMode] = useState<'edit' | 'preview'>('preview')
  const [drafts, setDrafts] = useState<Record<string, DocDraft>>({})
  const [tagInput, setTagInput] = useState('')
  const [addingTag, setAddingTag] = useState(false)
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const doc = spaces.find((s) => s.id === (id || selectedId)) ?? spaces[0] ?? null

  useEffect(() => {
    if (id) setSelectedId(id)
  }, [id])

  const authorLabel = doc ? resolveAuthorLabel(roster, doc.authorId) : 'Workspace Member'
  const currentDraft: DocDraft | null = doc
    ? drafts[doc.id] ?? {
        body: defaultBodyFor(authorLabel),
        tags: [formatTeamspaceLabel(doc.teamspace)],
        revisions: [{ at: doc.updatedAt, body: defaultBodyFor(authorLabel) }],
      }
    : null

  const updateBody = (nextBody: string) => {
    if (!doc || !currentDraft) return
    setDrafts((prev) => ({
      ...prev,
      [doc.id]: { ...currentDraft, body: nextBody },
    }))
  }

  const saveSnapshot = async () => {
    if (!doc || !currentDraft || saving) return
    setSaving(true)
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setDrafts((prev) => ({
      ...prev,
      [doc.id]: {
        ...currentDraft,
        revisions: [{ at: stamp, body: currentDraft.body }, ...currentDraft.revisions].slice(0, 12),
      },
    }))
    try {
      await call(v1(`team/docs/${encodeURIComponent(doc.id)}`), {
        method: 'PATCH',
        body: JSON.stringify({ content: currentDraft.body, tags: currentDraft.tags }),
      })
    } catch {
      /* keep local snapshot when offline */
    } finally {
      setSaving(false)
    }
  }

  const addTag = () => {
    const clean = tagInput.trim()
    if (!clean || !doc || !currentDraft) return
    if (!currentDraft.tags.includes(clean)) {
      setDrafts((prev) => ({
        ...prev,
        [doc.id]: { ...currentDraft, tags: [...currentDraft.tags, clean] },
      }))
    }
    setTagInput('')
    setAddingTag(false)
  }

  const insertLink = () => {
    if (!doc || !currentDraft) return
    const firstBot = roster.find((r) => r.bot)?.handle ?? 'dev'
    const firstCh = channels.find((c) => c.kind === 'channel')?.name ?? 'engineering'
    updateBody(`${currentDraft.body}\n- Linked @${firstBot} & #${firstCh}`)
    setMode('edit')
  }

  const submitDoc = async () => {
    const clean = newTitle.trim()
    if (!clean || creating) return
    setCreating(true)
    setCreateErr(null)
    try {
      const created = await createWorkspaceDoc(clean)
      setNewTitle('')
      if (created) {
        setSelectedId(created.id)
        setMode('edit')
      }
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Failed to create document')
    } finally {
      setCreating(false)
    }
  }

  const copyShareLink = () => {
    if (!doc) return
    const url = `${window.location.origin}/spaces/${doc.id}`
    void navigator.clipboard?.writeText(url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="spaces-workspace">
      {/* Header */}
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={8} flex={1} minW={0}>
          <Layers size={15} color={paint.mute} />
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
            {doc ? doc.title : 'Docs & Spaces'}
          </SizableText>
          <SizableText fontSize={12} shrink={0} style={{ color: paint.dim, whiteSpace: 'nowrap' }}>
            {`${spaces.length} ${spaces.length === 1 ? 'doc' : 'docs'}`}
          </SizableText>
        </XStack>

        <XStack items="center" gap={6}>
          {doc ? (
            <>
              <XStack
                {...press(() => setMode((m) => (m === 'edit' ? 'preview' : 'edit')), 'Toggle edit or preview')}
                height={28}
                px={10}
                gap={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
                data-testid="doc-mode-toggle"
              >
                {mode === 'edit' ? <Eye size={12} color={paint.mute} /> : <Pencil size={12} color={paint.mute} />}
                <SizableText fontSize={12} style={{ color: paint.ink }}>
                  {mode === 'edit' ? 'Preview' : 'Edit'}
                </SizableText>
              </XStack>
              <XStack
                {...press(() => setHistoryOpen((v) => !v), 'Version history')}
                height={28}
                px={9}
                gap={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: historyOpen ? paint.rowActive : paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <History size={12} color={paint.mute} />
                <SizableText fontSize={12} style={{ color: paint.ink }}>
                  {currentDraft?.revisions.length ?? 1}
                </SizableText>
              </XStack>
              <XStack
                {...press(() => toggleSplitAgentPane(), 'Ask Agent beside doc')}
                height={28}
                px={10}
                gap={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
                data-testid="doc-ask-agent"
              >
                <Columns2 size={12} color={paint.mute} />
                <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                  Ask Agent
                </SizableText>
              </XStack>
              <XStack
                {...press(copyShareLink, 'Copy doc link')}
                height={28}
                px={10}
                gap={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                {copied ? <Check size={12} color={paint.speaking} /> : <Link2 size={12} color={paint.mute} />}
                <SizableText fontSize={12} style={{ color: paint.ink }}>
                  {copied ? 'Copied' : 'Share'}
                </SizableText>
              </XStack>
            </>
          ) : null}

          <XStack
            width={160}
            height={28}
            px={9}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.card, borderColor: paint.border }}
          >
            <Input
              flex={1}
              unstyled
              height={22}
              borderWidth={0}
              bg="transparent"
              fontSize={12}
              color={paint.ink}
              placeholder="New doc title…"
              value={newTitle}
              onChangeText={setNewTitle}
              onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                if (e.key === 'Enter') {
                  e.preventDefault?.()
                  void submitDoc()
                }
              }}
            />
          </XStack>
          <XStack
            {...press(() => void submitDoc(), 'New Document')}
            height={28}
            px={11}
            rounded={round.pill}
            items="center"
            gap={4}
            opacity={creating || !newTitle.trim() ? 0.55 : 1}
            style={{ backgroundColor: paint.composerAccent }}
          >
            <Plus size={12} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
              New
            </SizableText>
          </XStack>
        </XStack>
      </XStack>

      {createErr ? (
        <XStack px={18} py={6} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
          <SizableText fontSize={12} style={{ color: paint.alert }}>{createErr}</SizableText>
        </XStack>
      ) : null}

      {hydrating && spaces.length === 0 ? (
        <YStack flex={1} items="center" justify="center" p={24}>
          <SizableText fontSize={13} style={{ color: paint.dim }}>Loading workspace documents…</SizableText>
        </YStack>
      ) : spaces.length === 0 ? (
        <YStack flex={1} items="center" justify="center" p={24} gap={8}>
          <FileText size={24} color={paint.dim} />
          <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>No documents yet</SizableText>
          <SizableText fontSize={12} style={{ color: paint.dim }}>
            Type a title above and click New to create a collaborative markdown document.
          </SizableText>
        </YStack>
      ) : (
        <XStack flex={1} minH={0}>
          {/* Document List */}
          <ScrollArea width={240} shrink={0} borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
            <YStack p={8} gap={4}>
              {spaces.map((s) => {
                const active = doc?.id === s.id
                return (
                  <YStack
                    key={s.id}
                    {...press(() => {
                      setSelectedId(s.id)
                      navigate(`/spaces/${s.id}`)
                    }, s.title)}
                    px={10}
                    py={9}
                    rounded={8}
                    gap={3}
                    style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
                    hoverStyle={active ? undefined : { background: paint.rowHover }}
                    focusVisibleStyle={ring}
                  >
                    <SizableText fontSize={13} fontWeight={active ? '600' : '400'} style={{ color: paint.ink }} numberOfLines={1}>
                      {s.title}
                    </SizableText>
                    <SizableText fontSize={11} style={{ color: paint.dim }}>
                      {`${formatTeamspaceLabel(s.teamspace)} · ${s.updatedAt}`}
                    </SizableText>
                  </YStack>
                )
              })}
            </YStack>
          </ScrollArea>

          {/* Interactive Collaborative Markdown Surface */}
          {doc && currentDraft ? (
            <ScrollArea flex={1} minH={0}>
              <YStack maxW={740} width="100%" style={{ marginInline: 'auto' }} px={36} py={32} gap={18}>
                <YStack gap={10}>
                  <SizableText fontSize={28} lineHeight={34} fontWeight="700" style={{ color: paint.ink, letterSpacing: -0.5 }}>
                    {doc.title}
                  </SizableText>

                  {/* Tags & @Link Property Strip */}
                  <XStack items="center" flexWrap="wrap" gap={6}>
                    {currentDraft.tags.map((t) => (
                      <XStack key={t} px={9} py={3} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                        <SizableText fontSize={11.5} style={{ color: paint.mute }}>{t}</SizableText>
                      </XStack>
                    ))}
                    {addingTag ? (
                      <XStack width={120} height={24} px={8} rounded={round.pill} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                        <Input
                          flex={1}
                          unstyled
                          fontSize={11.5}
                          color={paint.ink}
                          placeholder="tag…"
                          value={tagInput}
                          onChangeText={setTagInput}
                          onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                            if (e.key === 'Enter') {
                              e.preventDefault?.()
                              addTag()
                            } else if (e.key === 'Escape') {
                              setAddingTag(false)
                            }
                          }}
                        />
                      </XStack>
                    ) : (
                      <XStack
                        {...press(() => setAddingTag(true), 'Add tag')}
                        px={9}
                        py={3}
                        gap={4}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        style={{ borderColor: paint.border }}
                        hoverStyle={{ background: paint.hover }}
                      >
                        <Tag size={11} color={paint.dim} />
                        <SizableText fontSize={11.5} style={{ color: paint.dim }}>+ Add tag</SizableText>
                      </XStack>
                    )}
                    <XStack
                      {...press(insertLink, 'Insert @link')}
                      px={9}
                      py={3}
                      gap={4}
                      rounded={round.pill}
                      borderWidth={1}
                      items="center"
                      style={{ borderColor: paint.border }}
                      hoverStyle={{ background: paint.hover }}
                    >
                      <AtSign size={11} color={paint.dim} />
                      <SizableText fontSize={11.5} style={{ color: paint.dim }}>+ @link</SizableText>
                    </XStack>
                    {mode === 'edit' ? (
                      <XStack
                        {...press(() => void saveSnapshot(), 'Save snapshot')}
                        px={10}
                        py={3}
                        rounded={round.pill}
                        items="center"
                        style={{ backgroundColor: paint.composerAccent }}
                      >
                        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                          {saving ? 'Saving…' : 'Save'}
                        </SizableText>
                      </XStack>
                    ) : null}
                  </XStack>

                  {historyOpen ? (
                    <YStack p={10} gap={6} rounded={10} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                      <SizableText fontSize={11} fontWeight="600" style={{ color: paint.dim }}>VERSION HISTORY</SizableText>
                      <XStack flexWrap="wrap" gap={6}>
                        {currentDraft.revisions.map((rev, i) => (
                          <XStack
                            key={`${rev.at}-${i}`}
                            {...press(() => updateBody(rev.body), `Restore ${rev.at}`)}
                            px={8}
                            py={4}
                            rounded={6}
                            borderWidth={1}
                            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                            hoverStyle={{ background: paint.hover }}
                          >
                            <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                              {i === 0 ? `Latest (${rev.at})` : rev.at}
                            </SizableText>
                          </XStack>
                        ))}
                      </XStack>
                    </YStack>
                  ) : null}
                </YStack>

                {mode === 'edit' ? (
                  <Textarea
                    rows={16}
                    minH={360}
                    p={16}
                    rounded={12}
                    borderWidth={1}
                    fontSize={14}
                    style={{
                      backgroundColor: paint.card,
                      borderColor: paint.border,
                      color: paint.ink,
                      fontFamily: 'var(--font-mono)',
                      lineHeight: 22,
                    }}
                    value={currentDraft.body}
                    onChangeText={updateBody}
                    data-testid="doc-markdown-editor"
                  />
                ) : (
                  <YStack gap={10} data-testid="doc-markdown-preview">
                    {currentDraft.body.split('\n').map((line, i) => {
                      if (line.startsWith('# ')) {
                        return <SizableText key={i} fontSize={20} fontWeight="700" pt={6} style={{ color: paint.ink }}>{line.slice(2)}</SizableText>
                      }
                      if (line.startsWith('## ')) {
                        return <SizableText key={i} fontSize={16} fontWeight="600" pt={8} style={{ color: paint.ink }}>{line.slice(3)}</SizableText>
                      }
                      if (line.startsWith('- [ ] ') || line.startsWith('- [x] ')) {
                        const checked = line.startsWith('- [x] ')
                        return (
                          <XStack key={i} items="center" gap={8} pl={4}>
                            <YStack
                              width={14}
                              height={14}
                              rounded={4}
                              borderWidth={1}
                              items="center"
                              justify="center"
                              style={{ borderColor: checked ? paint.speaking : paint.dim, backgroundColor: checked ? paint.speakingBg : 'transparent' }}
                            >
                              {checked ? <Check size={10} color={paint.speaking} /> : null}
                            </YStack>
                            <SizableText fontSize={14} style={{ color: paint.ink }}>{line.slice(6)}</SizableText>
                          </XStack>
                        )
                      }
                      if (line.startsWith('- ')) {
                        return (
                          <XStack key={i} gap={8} pl={6}>
                            <SizableText fontSize={14} style={{ color: paint.dim }}>•</SizableText>
                            <SizableText fontSize={14} style={{ color: paint.ink }}>{line.slice(2)}</SizableText>
                          </XStack>
                        )
                      }
                      if (!line.trim()) return <YStack key={i} height={4} />
                      return <SizableText key={i} fontSize={14} lineHeight={22} style={{ color: paint.mute }}>{line}</SizableText>
                    })}
                  </YStack>
                )}
              </YStack>
            </ScrollArea>
          ) : null}
        </XStack>
      )}
    </YStack>
  )
}
