/**
 * Hanzo Studio & Creative Files Workspace (`/studio` & `/studio/:kind/:id`)
 *
 * Clean-room unified editor for all document & creative file types launched from
 * the left-rail `+` Create Spotlight modal:
 * - Design (`.fig` Vector UI Studio)
 * - Photoshop file (`.psd` Layered Raster Editor)
 * - Illustrator file (`.ai` Vector Illustration Studio)
 * - Spreadsheet (`.sheet` Formula Grid + CSV Export)
 * - Form (`.form` Intake Builder + Live Preview + Responses)
 * - Snippet (`.md` Reusable Templates & Checklists)
 * - Folder (Teamspace Folder Organizer)
 */
import { Input, ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import {
  Check,
  ClipboardList,
  Code2,
  Columns2,
  Component,
  Copy,
  Download,
  FileText,
  Folder,
  Image,
  PenTool,
  Plus,
  Table,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { openCreateModal } from '~/shell/CreateModal.tsx'
import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'
import { createWorkspaceDoc, toggleSplitAgentPane, useWorkspace } from '~/workspace/store.ts'
import { DesignEditor, IllustratorEditor, PhotoshopEditor } from './StudioCanvasEditors.tsx'
import {
  createStudioFile,
  hydrateStudioFiles,
  updateStudioFile,
  useStudioFiles,
  type FormField,
  type StudioFile,
  type StudioFileKind,
} from './studioStore.ts'

function evalFormula(raw: string, grid: string[][]): string {
  const s = (raw || '').trim()
  if (!s.startsWith('=')) return raw
  const expr = s.slice(1).trim().toUpperCase()
  const cellVal = (ref: string): number => {
    const m = /^([A-Z])(\d+)$/.exec(ref.trim())
    if (!m) return Number(ref) || 0
    const col = m[1].charCodeAt(0) - 65
    const row = Number(m[2]) - 1
    const v = grid[row]?.[col] ?? ''
    return Number(v.startsWith('=') ? evalFormula(v, grid) : v) || 0
  }
  const rangeVals = (range: string): number[] => {
    const [a, b] = range.split(':')
    const m1 = /^([A-Z])(\d+)$/.exec((a || '').trim())
    const m2 = /^([A-Z])(\d+)$/.exec((b || '').trim())
    if (!m1 || !m2) return []
    const c1 = m1[1].charCodeAt(0) - 65
    const r1 = Number(m1[2]) - 1
    const c2 = m2[1].charCodeAt(0) - 65
    const r2 = Number(m2[2]) - 1
    const out: number[] = []
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
      for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
        out.push(cellVal(`${String.fromCharCode(65 + c)}${r + 1}`))
      }
    }
    return out
  }
  const sumM = /^SUM\(([^)]+)\)$/.exec(expr)
  if (sumM) return String(rangeVals(sumM[1]).reduce((a, b) => a + b, 0))
  const avgM = /^AVG\(([^)]+)\)$/.exec(expr)
  if (avgM) {
    const vals = rangeVals(avgM[1])
    return vals.length ? String(Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100) : '0'
  }
  const binM = /^([A-Z]\d+|\d+(?:\.\d+)?)\s*([+\-*/])\s*([A-Z]\d+|\d+(?:\.\d+)?)$/.exec(expr)
  if (binM) {
    const lhs = cellVal(binM[1])
    const rhs = cellVal(binM[3])
    if (binM[2] === '+') return String(lhs + rhs)
    if (binM[2] === '-') return String(lhs - rhs)
    if (binM[2] === '*') return String(lhs * rhs)
    if (binM[2] === '/') return rhs ? String(Math.round((lhs / rhs) * 100) / 100) : '0'
  }
  return raw
}

function SpreadsheetEditor({ file, onChange }: { file: StudioFile; onChange: (p: Partial<StudioFile>) => void }) {
  const grid = file.sheetGrid ?? [['A', 'B', 'C', 'D']]
  const [active, setActive] = useState<{ r: number; c: number }>({ r: 1, c: 3 })
  const cols = grid[0]?.length ?? 4

  const setCell = (r: number, c: number, val: string) => {
    const next = grid.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row))
    onChange({ sheetGrid: next })
  }

  const addRow = () => onChange({ sheetGrid: [...grid, Array.from({ length: cols }, () => '')] })

  const exportCsv = () => {
    const csv = grid
      .map((row) => row.map((v) => `"${evalFormula(v, grid).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${file.title.replace(/\s+/g, '-').toLowerCase()}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const activeRef = `${String.fromCharCode(65 + active.c)}${active.r + 1}`
  const activeRaw = grid[active.r]?.[active.c] ?? ''

  return (
    <YStack flex={1} minH={0}>
      <XStack height={42} px={14} items="center" justify="space-between" gap={10} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <XStack flex={1} items="center" gap={8}>
          <XStack px={8} height={26} rounded={6} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>{activeRef}</SizableText>
          </XStack>
          <XStack flex={1} maxW={420} px={10} height={26} rounded={6} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <Input
              flex={1}
              unstyled
              fontSize={12}
              color={paint.ink}
              placeholder="Value or formula (=SUM(B2:B4), =B2*C2)"
              value={activeRaw}
              onChangeText={(v) => setCell(active.r, active.c, v)}
            />
          </XStack>
        </XStack>
        <XStack items="center" gap={6}>
          <XStack {...press(addRow, 'Add row')} height={26} px={9} gap={4} rounded={round.pill} borderWidth={1} items="center" style={{ backgroundColor: paint.elevated, borderColor: paint.border }}>
            <Plus size={11} color={paint.mute} />
            <SizableText fontSize={11.5} style={{ color: paint.ink }}>Row</SizableText>
          </XStack>
          <XStack {...press(exportCsv, 'Export CSV')} height={26} px={10} gap={5} rounded={round.pill} items="center" style={{ backgroundColor: paint.composerAccent }}>
            <Download size={11} color={paint.composerAccentInk} />
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>Export CSV</SizableText>
          </XStack>
        </XStack>
      </XStack>

      <ScrollArea flex={1} minH={0}>
        <YStack p={16}>
          <XStack borderWidth={1} rounded={10} overflow="hidden" style={{ borderColor: paint.border }}>
            <YStack flex={1}>
              <XStack borderBottomWidth={1} style={{ borderBottomColor: paint.rule, backgroundColor: paint.card }}>
                <YStack width={42} py={7} items="center" borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
                  <SizableText fontSize={10.5} style={{ color: paint.dim }}>#</SizableText>
                </YStack>
                {Array.from({ length: cols }, (_, ci) => (
                  <YStack key={ci} flex={1} py={7} px={10} borderRightWidth={ci < cols - 1 ? 1 : 0} style={{ borderRightColor: paint.rule }}>
                    <SizableText fontSize={11} fontWeight="600" style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                      {String.fromCharCode(65 + ci)}
                    </SizableText>
                  </YStack>
                ))}
              </XStack>
              {grid.map((row, ri) => (
                <XStack key={ri} borderBottomWidth={ri < grid.length - 1 ? 1 : 0} style={{ borderBottomColor: paint.rule }}>
                  <YStack width={42} py={8} items="center" borderRightWidth={1} style={{ borderRightColor: paint.rule, backgroundColor: paint.card }}>
                    <SizableText fontSize={10.5} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>{ri + 1}</SizableText>
                  </YStack>
                  {row.map((cell, ci) => {
                    const isFocused = active.r === ri && active.c === ci
                    const display = isFocused ? cell : evalFormula(cell, grid)
                    return (
                      <XStack
                        key={ci}
                        flex={1}
                        px={10}
                        py={7}
                        borderRightWidth={ci < cols - 1 ? 1 : 0}
                        onPress={() => setActive({ r: ri, c: ci })}
                        style={{
                          borderRightColor: paint.rule,
                          backgroundColor: isFocused ? paint.rowActive : ri === 0 ? paint.elevated : 'transparent',
                        }}
                      >
                        <Input
                          flex={1}
                          unstyled
                          fontSize={12.5}
                          fontWeight={ri === 0 ? '600' : '400'}
                          color={paint.ink}
                          value={display}
                          onFocus={() => setActive({ r: ri, c: ci })}
                          onChangeText={(v) => setCell(ri, ci, v)}
                        />
                      </XStack>
                    )
                  })}
                </XStack>
              ))}
            </YStack>
          </XStack>
        </YStack>
      </ScrollArea>
    </YStack>
  )
}

function FormEditor({ file, onChange }: { file: StudioFile; onChange: (p: Partial<StudioFile>) => void }) {
  const fields = file.formFields ?? []
  const responses = file.formResponses ?? []
  const [tab, setTab] = useState<'build' | 'preview' | 'responses'>('build')
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [newLabel, setNewLabel] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const addField = () => {
    const clean = newLabel.trim()
    if (!clean) return
    const next: FormField = { id: `f-${Date.now().toString(36)}`, label: clean, type: 'text', required: false }
    onChange({ formFields: [...fields, next] })
    setNewLabel('')
  }

  const submitPreview = () => {
    onChange({ formResponses: [{ submittedAt: new Date().toLocaleTimeString(), ...draft }, ...responses] })
    setDraft({})
    setSubmitted(true)
    setTimeout(() => setSubmitted(false), 1800)
  }

  return (
    <YStack flex={1} minH={0}>
      <XStack height={42} px={16} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <XStack items="center" gap={6}>
          {(['build', 'preview', 'responses'] as const).map((t) => (
            <XStack
              key={t}
              {...press(() => setTab(t), t)}
              height={26}
              px={10}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: tab === t ? paint.rowActive : 'transparent' }}
            >
              <SizableText fontSize={12} fontWeight={tab === t ? '600' : '400'} style={{ color: tab === t ? paint.ink : paint.mute, textTransform: 'capitalize' }}>
                {t === 'responses' ? `Responses (${responses.length})` : t}
              </SizableText>
            </XStack>
          ))}
        </XStack>
      </XStack>

      <ScrollArea flex={1} minH={0}>
        <YStack maxW={640} width="100%" style={{ marginInline: 'auto' }} p={28} gap={14}>
          {tab === 'responses' ? (
            responses.length === 0 ? (
              <SizableText fontSize={13} style={{ color: paint.dim }}>No responses yet — submit one from the Preview tab.</SizableText>
            ) : (
              responses.map((r, i) => (
                <YStack key={i} p={12} rounded={10} borderWidth={1} gap={4} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <SizableText fontSize={11} style={{ color: paint.dim }}>{r.submittedAt}</SizableText>
                  {fields.map((f) => (
                    <SizableText key={f.id} fontSize={12.5} style={{ color: paint.ink }}>
                      {`${f.label}: ${r[f.id] || '—'}`}
                    </SizableText>
                  ))}
                </YStack>
              ))
            )
          ) : (
            <>
              {fields.map((f) => (
                <YStack key={f.id} p={12} rounded={10} borderWidth={1} gap={6} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.ink }}>
                    {f.label}{f.required ? ' *' : ''}
                  </SizableText>
                  <XStack px={10} height={34} rounded={8} borderWidth={1} items="center" style={{ backgroundColor: paint.panel, borderColor: paint.border }}>
                    <Input
                      flex={1}
                      unstyled
                      fontSize={13}
                      color={paint.ink}
                      placeholder={tab === 'preview' ? `Enter ${f.label.toLowerCase()}…` : `${f.type} field`}
                      value={draft[f.id] ?? ''}
                      onChangeText={(v) => setDraft((d) => ({ ...d, [f.id]: v }))}
                    />
                  </XStack>
                </YStack>
              ))}
              {tab === 'build' ? (
                <XStack gap={8} items="center">
                  <XStack flex={1} px={10} height={34} rounded={8} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                    <Input flex={1} unstyled fontSize={13} color={paint.ink} placeholder="Add new field label…" value={newLabel} onChangeText={setNewLabel} />
                  </XStack>
                  <XStack {...press(addField, 'Add field')} height={34} px={14} rounded={round.pill} items="center" style={{ backgroundColor: paint.composerAccent }}>
                    <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>+ Add field</SizableText>
                  </XStack>
                </XStack>
              ) : (
                <XStack items="center" gap={10}>
                  <XStack {...press(submitPreview, 'Submit form')} height={34} px={16} rounded={round.pill} items="center" style={{ backgroundColor: paint.composerAccent }}>
                    <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>Submit response</SizableText>
                  </XStack>
                  {submitted ? <SizableText fontSize={12} style={{ color: paint.speaking }}>Saved to Hanzo Base</SizableText> : null}
                </XStack>
              )}
            </>
          )}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}

function SnippetEditor({ file, onChange }: { file: StudioFile; onChange: (p: Partial<StudioFile>) => void }) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const body = file.snippetBody ?? ''

  const copySnippet = () => {
    void navigator.clipboard?.writeText(body).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const insertAsDoc = async () => {
    const doc = await createWorkspaceDoc(file.title).catch(() => null)
    navigate(doc ? `/spaces/${doc.id}` : '/spaces')
  }

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack maxW={720} width="100%" style={{ marginInline: 'auto' }} p={32} gap={16}>
        <XStack items="center" justify="space-between">
          <SizableText fontSize={12} style={{ color: paint.dim }}>REUSABLE SNIPPET TEMPLATE</SizableText>
          <XStack gap={6}>
            <XStack {...press(copySnippet, 'Copy snippet')} height={28} px={10} gap={5} rounded={round.pill} borderWidth={1} items="center" style={{ backgroundColor: paint.elevated, borderColor: paint.border }}>
              {copied ? <Check size={12} color={paint.speaking} /> : <Copy size={12} color={paint.mute} />}
              <SizableText fontSize={12} style={{ color: paint.ink }}>{copied ? 'Copied' : 'Copy'}</SizableText>
            </XStack>
            <XStack {...press(() => void insertAsDoc(), 'Use in new document')} height={28} px={11} gap={5} rounded={round.pill} items="center" style={{ backgroundColor: paint.composerAccent }}>
              <FileText size={12} color={paint.composerAccentInk} />
              <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>Use in Doc</SizableText>
            </XStack>
          </XStack>
        </XStack>
        <Textarea
          rows={14}
          minH={320}
          p={16}
          rounded={12}
          borderWidth={1}
          fontSize={13.5}
          style={{
            backgroundColor: paint.card,
            borderColor: paint.border,
            color: paint.ink,
            fontFamily: 'var(--font-mono)',
            lineHeight: 22,
          }}
          value={body}
          onChangeText={(v) => onChange({ snippetBody: v })}
        />
      </YStack>
    </ScrollArea>
  )
}

function FolderView({ file }: { file: StudioFile }) {
  const navigate = useNavigate()
  const { files } = useStudioFiles()
  const { spaces } = useWorkspace()
  const otherFiles = files.filter((f) => f.id !== file.id)

  return (
    <ScrollArea flex={1} minH={0}>
      <YStack maxW={760} width="100%" style={{ marginInline: 'auto' }} p={28} gap={16}>
        <XStack items="center" justify="space-between">
          <SizableText fontSize={12} style={{ color: paint.dim }}>{`${spaces.length + otherFiles.length} items in workspace`}</SizableText>
          <XStack {...press(() => openCreateModal(), 'New file in folder')} height={28} px={12} gap={5} rounded={round.pill} items="center" style={{ backgroundColor: paint.composerAccent }}>
            <Plus size={12} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>New item</SizableText>
          </XStack>
        </XStack>
        <YStack gap={6}>
          {otherFiles.map((f) => (
            <XStack
              key={f.id}
              {...press(() => navigate(`/studio/${f.kind}/${f.id}`), f.title)}
              px={14}
              py={10}
              rounded={10}
              borderWidth={1}
              items="center"
              justify="space-between"
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
              hoverStyle={{ background: paint.rowHover }}
            >
              <SizableText fontSize={13} fontWeight="500" style={{ color: paint.ink }}>{f.title}</SizableText>
              <SizableText fontSize={11.5} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>{`${f.kind}${f.ext}`}</SizableText>
            </XStack>
          ))}
          {spaces.map((d) => (
            <XStack
              key={d.id}
              {...press(() => navigate(`/spaces/${d.id}`), d.title)}
              px={14}
              py={10}
              rounded={10}
              borderWidth={1}
              items="center"
              justify="space-between"
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
              hoverStyle={{ background: paint.rowHover }}
            >
              <SizableText fontSize={13} fontWeight="500" style={{ color: paint.ink }}>{d.title}</SizableText>
              <SizableText fontSize={11.5} style={{ color: paint.dim }}>Document</SizableText>
            </XStack>
          ))}
        </YStack>
      </YStack>
    </ScrollArea>
  )
}

function iconFor(kind: StudioFileKind) {
  switch (kind) {
    case 'design':
      return Component
    case 'photoshop':
      return Image
    case 'illustrator':
      return PenTool
    case 'spreadsheet':
      return Table
    case 'form':
      return ClipboardList
    case 'folder':
      return Folder
    case 'snippet':
      return Code2
  }
}

export function StudioWorkspace() {
  const { kind, id } = useParams()
  const navigate = useNavigate()
  const { files } = useStudioFiles()

  useEffect(() => {
    void hydrateStudioFiles()
  }, [])

  const requestedKind = (kind as StudioFileKind | undefined) ?? undefined
  const activeFile =
    files.find((f) => f.id === id) ??
    (requestedKind ? files.find((f) => f.kind === requestedKind) : files[0]) ??
    null

  const handleCreateQuick = async (k: StudioFileKind) => {
    const created = await createStudioFile(k)
    navigate(`/studio/${created.kind}/${created.id}`)
  }

  const ActiveIcon = activeFile ? iconFor(activeFile.kind) : Component

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="studio-workspace">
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
          <ActiveIcon size={15} color={paint.mute} />
          {activeFile ? (
            <Input
              flex={1}
              maxW={360}
              unstyled
              fontSize={14}
              fontWeight="600"
              color={paint.ink}
              value={activeFile.title}
              onChangeText={(v) => updateStudioFile(activeFile.id, { title: v })}
            />
          ) : (
            <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
              Files & Creative Studio
            </SizableText>
          )}
          {activeFile?.ext ? (
            <XStack px={7} py={2} rounded={6} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
              <SizableText fontSize={11} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                {activeFile.ext}
              </SizableText>
            </XStack>
          ) : null}
        </XStack>

        <XStack items="center" gap={6}>
          <XStack
            {...press(() => toggleSplitAgentPane(), 'Ask Agent beside file')}
            height={28}
            px={10}
            gap={5}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
          >
            <Columns2 size={12} color={paint.mute} />
            <SizableText fontSize={12} style={{ color: paint.ink }}>Ask Agent</SizableText>
          </XStack>
          <XStack
            {...press(() => openCreateModal(), 'Create new file')}
            height={28}
            px={11}
            gap={4}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
          >
            <Plus size={12} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>New</SizableText>
          </XStack>
        </XStack>
      </XStack>

      {!activeFile ? (
        <YStack flex={1} items="center" justify="center" p={28} gap={14}>
          <SizableText fontSize={16} fontWeight="600" style={{ color: paint.ink }}>
            Create a file in Hanzo Studio
          </SizableText>
          <XStack flexWrap="wrap" justify="center" gap={8} maxW={640}>
            {(
              [
                ['design', 'Design (.fig)'],
                ['photoshop', 'Photoshop (.psd)'],
                ['illustrator', 'Illustrator (.ai)'],
                ['spreadsheet', 'Spreadsheet'],
                ['form', 'Form'],
                ['snippet', 'Snippet'],
                ['folder', 'Folder'],
              ] as const
            ).map(([k, label]) => (
              <XStack
                key={k}
                {...press(() => void handleCreateQuick(k), label)}
                px={12}
                py={8}
                rounded={10}
                borderWidth={1}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
                hoverStyle={{ background: paint.rowHover }}
              >
                <SizableText fontSize={12.5} style={{ color: paint.ink }}>{label}</SizableText>
              </XStack>
            ))}
          </XStack>
        </YStack>
      ) : activeFile.kind === 'design' ? (
        <DesignEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : activeFile.kind === 'photoshop' ? (
        <PhotoshopEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : activeFile.kind === 'illustrator' ? (
        <IllustratorEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : activeFile.kind === 'spreadsheet' ? (
        <SpreadsheetEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : activeFile.kind === 'form' ? (
        <FormEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : activeFile.kind === 'snippet' ? (
        <SnippetEditor file={activeFile} onChange={(p) => updateStudioFile(activeFile.id, p)} />
      ) : (
        <FolderView file={activeFile} />
      )}
    </YStack>
  )
}
