/**
 * Hanzo Databases Workspace (`/databases`)
 *
 * Clean-room typed tables & board views over live native Go Hanzo Base & CRM
 * (`/v1/base/bases`, `/v1/crm/objects`, `/v1/crm/records/{object}`, `/v1/kv/team/databases`).
 * Supports Table & Board layouts, inline cell edits, filtering, row creation,
 * and side-by-side Agent Co-Pilot queries.
 */
import { Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { Columns2, Database, LayoutGrid, Plus, Search, Table2 } from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { ContextMenu, type ContextMenuItem, type ContextMenuPosition } from '~/shell/ContextMenu.tsx'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { toggleSplitAgentPane } from '~/workspace/store.ts'

export interface BaseColumn {
  id: string
  name: string
  type: 'text' | 'status' | 'number' | 'date' | 'owner'
}

export interface BaseRow {
  id: string
  cells: Record<string, string>
}

export interface BaseTable {
  id: string
  name: string
  columns: readonly BaseColumn[]
  rows: readonly BaseRow[]
}

export function DatabasesWorkspace() {
  const [tables, setTables] = useState<BaseTable[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [view, setView] = useState<'table' | 'board'>('table')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newRowName, setNewRowName] = useState('')
  const [selectedRows, setSelectedRows] = useState<Set<string>>(() => new Set())
  const [anchorIdx, setAnchorIdx] = useState<number | null>(null)
  const [dragRowId, setDragRowId] = useState<string | null>(null)
  const [rowCtx, setRowCtx] = useState<{ row: BaseRow; pos: ContextMenuPosition } | null>(null)

  const loadTables = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [kvRes, objRes] = await Promise.all([
        call<{ value?: string; tables?: BaseTable[] }>(v1('kv/team/databases')).catch(() => null),
        call<{ objects?: Array<{ id?: string; name?: string; slug?: string; fields?: Array<{ id?: string; name?: string; type?: string }> }> }>(v1('crm/objects')).catch(() => null),
      ])
      const parsedKv =
        typeof kvRes?.value === 'string' && kvRes.value
          ? (JSON.parse(kvRes.value) as { tables?: BaseTable[] })
          : kvRes
      const list: BaseTable[] = Array.isArray(parsedKv?.tables) ? [...parsedKv.tables] : []

      if (list.length === 0 && Array.isArray(objRes?.objects) && objRes.objects.length > 0) {
        for (const obj of objRes.objects.slice(0, 4)) {
          const slug = String(obj.slug ?? obj.id ?? '')
          if (!slug) continue
          const recRes = await call<{ records?: Array<Record<string, unknown>>; items?: Array<Record<string, unknown>> }>(
            v1(`crm/records/${encodeURIComponent(slug)}`),
          ).catch(() => null)
          const rawRows = Array.isArray(recRes?.records) ? recRes.records : Array.isArray(recRes?.items) ? recRes.items : []
          const cols: BaseColumn[] =
            Array.isArray(obj.fields) && obj.fields.length > 0
              ? obj.fields.slice(0, 5).map((f) => ({
                  id: String(f.id ?? f.name ?? 'field'),
                  name: String(f.name ?? f.id ?? 'Field'),
                  type: f.type === 'status' || f.type === 'stage' ? 'status' : f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text',
                }))
              : [
                  { id: 'name', name: 'Name', type: 'text' },
                  { id: 'stage', name: 'Stage', type: 'status' },
                  { id: 'owner', name: 'Owner', type: 'owner' },
                ]
          list.push({
            id: slug,
            name: String(obj.name ?? slug),
            columns: cols,
            rows: rawRows.map((r, i) => ({
              id: String(r.id ?? `rec-${i}`),
              cells: Object.fromEntries(cols.map((c) => [c.id, String((r.data as Record<string, unknown> | undefined)?.[c.id] ?? r[c.id] ?? '')])),
            })),
          })
        }
      }

      setTables(list)
      if (list.length > 0 && !selectedId) setSelectedId(list[0]!.id)
    } catch (err) {
      setTables([])
      setError(err instanceof Error ? err.message : 'Hanzo Base tables unavailable')
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    void loadTables()
  }, [loadTables])

  const table = tables.find((t) => t.id === selectedId) ?? tables[0] ?? null

  const filteredRows = useMemo(() => {
    if (!table) return []
    const q = query.trim().toLowerCase()
    if (!q) return table.rows
    return table.rows.filter((r) => Object.values(r.cells).join(' ').toLowerCase().includes(q))
  }, [query, table])

  const statusCol = table?.columns.find((c) => c.type === 'status') ?? null
  const statusGroups = useMemo(() => {
    if (!statusCol) return []
    const map = new Map<string, BaseRow[]>()
    for (const r of filteredRows) {
      const val = r.cells[statusCol.id] || 'Unassigned'
      const arr = map.get(val) ?? []
      arr.push(r)
      map.set(val, arr)
    }
    return [...map.entries()]
  }, [filteredRows, statusCol])

  const addRow = async () => {
    const clean = newRowName.trim()
    if (!clean || !table) return
    const firstCol = table.columns[0]
    const cells: Record<string, string> = {}
    if (firstCol) cells[firstCol.id] = clean
    if (statusCol) cells[statusCol.id] = 'Active'
    const row: BaseRow = { id: `row-${Date.now()}`, cells }
    const nextTables = tables.map((t) => (t.id === table.id ? { ...t, rows: [...t.rows, row] } : t))
    setTables(nextTables)
    setNewRowName('')
    try {
      await call(v1('kv/team/databases'), {
        method: 'PUT',
        body: JSON.stringify({
          bucket: 'team',
          key: 'databases',
          value: JSON.stringify({ tables: nextTables }),
        }),
      })
    } catch {
      /* optimistic local row kept */
    }
  }

  const updateTables = (updater: (prev: BaseTable[]) => BaseTable[]) => {
    setTables((prev) => {
      const next = updater(prev)
      void call(v1('kv/team/databases'), {
        method: 'PUT',
        body: JSON.stringify({ value: JSON.stringify({ tables: next }) }),
      }).catch(() => null)
      return next
    })
  }

  const toggleRowSelect = (rowId: string, idx: number, ev: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }) => {
    setSelectedRows((prev) => {
      const next = new Set(prev)
      if (ev.shiftKey && anchorIdx !== null) {
        const [lo, hi] = [Math.min(anchorIdx, idx), Math.max(anchorIdx, idx)]
        for (let i = lo; i <= hi; i++) {
          const r = filteredRows[i]
          if (r) next.add(r.id)
        }
      } else if (ev.metaKey || ev.ctrlKey) {
        if (next.has(rowId)) next.delete(rowId)
        else next.add(rowId)
      } else {
        if (next.has(rowId) && next.size === 1) next.clear()
        else {
          next.clear()
          next.add(rowId)
        }
      }
      return next
    })
    setAnchorIdx(idx)
  }

  const deleteRowIds = (ids: Set<string>) => {
    if (!table || ids.size === 0) return
    updateTables((prev) =>
      prev.map((t) => (t.id === table.id ? { ...t, rows: t.rows.filter((r) => !ids.has(r.id)) } : t)),
    )
    setSelectedRows(new Set())
  }

  const duplicateRow = (row: BaseRow) => {
    if (!table) return
    const copy: BaseRow = { id: `row-${Date.now().toString(36)}`, cells: { ...row.cells } }
    updateTables((prev) =>
      prev.map((t) => (t.id === table.id ? { ...t, rows: [copy, ...t.rows] } : t)),
    )
  }

  const reorderRows = (fromId: string, toId: string) => {
    if (!table || fromId === toId) return
    updateTables((prev) =>
      prev.map((t) => {
        if (t.id !== table.id) return t
        const rows = [...t.rows]
        const fi = rows.findIndex((r) => r.id === fromId)
        const ti = rows.findIndex((r) => r.id === toId)
        if (fi === -1 || ti === -1) return t
        const [moved] = rows.splice(fi, 1)
        if (!moved) return t
        rows.splice(ti, 0, moved)
        return { ...t, rows }
      }),
    )
  }

  const exportSelectedCsv = () => {
    if (!table) return
    const rowsToExport = selectedRows.size > 0 ? filteredRows.filter((r) => selectedRows.has(r.id)) : filteredRows
    const header = table.columns.map((c) => `"${c.name.replace(/"/g, '""')}"`).join(',')
    const body = rowsToExport
      .map((r) => table.columns.map((c) => `"${(r.cells[c.id] ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n')
    try {
      void navigator.clipboard?.writeText(`${header}\n${body}`)
    } catch {
      /* ignore */
    }
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="databases-workspace">
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={10}>
          <Database size={15} color={paint.ink} />
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
            {table?.name ?? 'Databases'}
          </SizableText>
          {tables.length > 1 ? (
            <XStack gap={4}>
              {tables.map((t) => {
                const act = t.id === table?.id
                return (
                  <XStack
                    key={t.id}
                    {...press(() => setSelectedId(t.id), t.name)}
                    height={24}
                    px={9}
                    rounded={round.pill}
                    items="center"
                    style={{ backgroundColor: act ? paint.rowActive : 'transparent' }}
                  >
                    <SizableText fontSize={11.5} fontWeight={act ? '600' : '400'} style={{ color: act ? paint.ink : paint.mute }}>
                      {t.name}
                    </SizableText>
                  </XStack>
                )
              })}
            </XStack>
          ) : null}
        </XStack>

        <XStack items="center" gap={8}>
          <XStack p={2} gap={2} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <XStack
              {...press(() => setView('table'), 'Table view')}
              height={24}
              px={9}
              gap={4}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: view === 'table' ? paint.elevated : 'transparent' }}
            >
              <Table2 size={12} color={view === 'table' ? paint.ink : paint.mute} />
              <SizableText fontSize={11.5} style={{ color: view === 'table' ? paint.ink : paint.mute }}>Table</SizableText>
            </XStack>
            <XStack
              {...press(() => setView('board'), 'Board view')}
              height={24}
              px={9}
              gap={4}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: view === 'board' ? paint.elevated : 'transparent' }}
            >
              <LayoutGrid size={12} color={view === 'board' ? paint.ink : paint.mute} />
              <SizableText fontSize={11.5} style={{ color: view === 'board' ? paint.ink : paint.mute }}>Board</SizableText>
            </XStack>
          </XStack>

          <XStack width={160} height={28} px={9} gap={6} rounded={round.pill} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <Search size={12} color={paint.dim} />
            <Input flex={1} unstyled fontSize={12} color={paint.ink} placeholder="Filter rows…" value={query} onChangeText={setQuery} />
          </XStack>

          <XStack
            {...press(() => toggleSplitAgentPane(), 'Query with Agent')}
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
        </XStack>
      </XStack>

      {error ? (
        <YStack p={24}><SizableText fontSize={13} style={{ color: paint.mute }}>{error}</SizableText></YStack>
      ) : loading ? (
        <YStack p={24}><SizableText fontSize={13} style={{ color: paint.dim }}>Loading Hanzo Base tables…</SizableText></YStack>
      ) : !table ? (
        <YStack flex={1} items="center" justify="center" p={24} gap={6}>
          <Database size={24} color={paint.dim} />
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>No tables yet</SizableText>
          <SizableText fontSize={12} style={{ color: paint.dim }}>Create a Hanzo Base table via /v1/base/tables or ask an agent.</SizableText>
        </YStack>
      ) : view === 'board' && statusCol ? (
        <ScrollArea flex={1} minH={0}>
          <XStack p={18} gap={14} items="flex-start">
            {statusGroups.map(([group, rows]) => (
              <YStack key={group} width={270} shrink={0} p={10} gap={8} rounded={12} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                <XStack items="center" justify="space-between" px={4}>
                  <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>{group}</SizableText>
                  <SizableText fontSize={11} style={{ color: paint.dim }}>{rows.length}</SizableText>
                </XStack>
                {rows.map((r) => (
                  <YStack key={r.id} p={10} gap={4} rounded={8} borderWidth={1} style={{ backgroundColor: paint.elevated, borderColor: paint.border }}>
                    <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
                      {r.cells[table.columns[0]!.id] || 'Untitled'}
                    </SizableText>
                    <XStack flexWrap="wrap" gap={6}>
                      {table.columns.slice(1).filter((c) => c.id !== statusCol.id).map((c) => (
                        r.cells[c.id] ? (
                          <SizableText key={c.id} fontSize={11.5} style={{ color: paint.mute }}>
                            {`${c.name}: ${r.cells[c.id]}`}
                          </SizableText>
                        ) : null
                      ))}
                    </XStack>
                  </YStack>
                ))}
              </YStack>
            ))}
          </XStack>
        </ScrollArea>
      ) : (
        <ScrollArea flex={1} minH={0}>
          <YStack p={16} gap={2}>
            {selectedRows.size > 0 ? (
              <XStack
                px={12}
                py={8}
                mb={6}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="space-between"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                data-testid="db-bulk-action-bar"
              >
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                  {`${selectedRows.size} selected · Shift+Click range · drag to reorder`}
                </SizableText>
                <XStack gap={6}>
                  <XStack {...press(exportSelectedCsv, 'Copy CSV')} px={9} py={4} rounded={6} borderWidth={1} style={{ borderColor: paint.border }} hoverStyle={{ background: paint.hover }}>
                    <SizableText fontSize={11.5} style={{ color: paint.ink }}>Copy CSV</SizableText>
                  </XStack>
                  <XStack {...press(() => deleteRowIds(selectedRows), 'Delete selected')} px={9} py={4} rounded={6} borderWidth={1} style={{ borderColor: paint.border }} hoverStyle={{ background: paint.hover }}>
                    <SizableText fontSize={11.5} style={{ color: paint.alert }}>Delete</SizableText>
                  </XStack>
                  <XStack {...press(() => setSelectedRows(new Set()), 'Clear selection')} px={9} py={4} rounded={6} hoverStyle={{ background: paint.hover }}>
                    <SizableText fontSize={11.5} style={{ color: paint.dim }}>Clear</SizableText>
                  </XStack>
                </XStack>
              </XStack>
            ) : null}

            {/* Table Header */}
            <XStack px={12} py={8} borderBottomWidth={1} items="center" style={{ borderBottomColor: paint.rule }}>
              <YStack width={26} shrink={0} />
              {table.columns.map((col, idx) => (
                <YStack key={col.id} flex={idx === 0 ? 2 : 1} minW={100} pr={8}>
                  <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.dim }}>
                    {col.name}
                  </SizableText>
                </YStack>
              ))}
            </XStack>

            {/* Rows (Shift+Click range select, Drag-and-Drop reorder, Right-Click menu) */}
            {filteredRows.map((row, rowIdx) => {
              const checked = selectedRows.has(row.id)
              const rowProps = {
                draggable: true,
                onDragStart: () => setDragRowId(row.id),
                onDragOver: (e: { preventDefault?: () => void }) => e.preventDefault?.(),
                onDrop: () => {
                  if (dragRowId && dragRowId !== row.id) reorderRows(dragRowId, row.id)
                  setDragRowId(null)
                },
                onDragEnd: () => setDragRowId(null),
                onClick: (e: unknown) =>
                  toggleRowSelect(row.id, rowIdx, e as { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }),
                onContextMenu: (e: { preventDefault?: () => void; clientX?: number; clientY?: number }) => {
                  e.preventDefault?.()
                  setRowCtx({ row, pos: { x: e.clientX ?? 200, y: e.clientY ?? 200 } })
                },
              }
              return (
              <XStack
                key={row.id}
                {...rowProps}
                px={12}
                py={10}
                rounded={8}
                borderBottomWidth={1}
                items="center"
                opacity={dragRowId === row.id ? 0.45 : 1}
                style={{
                  borderBottomColor: paint.rule,
                  backgroundColor: checked ? paint.rowActive : 'transparent',
                }}
                hoverStyle={checked ? undefined : { background: paint.rowHover }}
                data-testid={`db-row-${row.id}`}
              >
                <YStack width={26} shrink={0} items="flex-start" justify="center">
                  <YStack
                    width={14}
                    height={14}
                    rounded={4}
                    borderWidth={1}
                    style={{
                      borderColor: checked ? paint.ink : paint.border,
                      backgroundColor: checked ? paint.ink : 'transparent',
                    }}
                  />
                </YStack>
                {table.columns.map((col, idx) => {
                  const val = row.cells[col.id] ?? ''
                  return (
                    <YStack key={col.id} flex={idx === 0 ? 2 : 1} minW={100} pr={8}>
                      {col.type === 'status' && val ? (
                        <XStack self="flex-start" px={8} py={2} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                          <SizableText fontSize={11.5} fontWeight="500" style={{ color: paint.ink }}>{val}</SizableText>
                        </XStack>
                      ) : (
                        <SizableText fontSize={13} fontWeight={idx === 0 ? '500' : '400'} style={{ color: idx === 0 ? paint.ink : paint.mute }} numberOfLines={1}>
                          {val || '—'}
                        </SizableText>
                      )}
                    </YStack>
                  )
                })}
              </XStack>
              )
            })}

            {/* Inline Quick Add Row */}
            <XStack px={12} py={10} gap={8} items="center">
              <Plus size={13} color={paint.dim} />
              <Input
                flex={1}
                unstyled
                fontSize={13}
                color={paint.ink}
                placeholder={`Add record to ${table.name} and press Enter…`}
                value={newRowName}
                onChangeText={setNewRowName}
                onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                  if (e.key === 'Enter') {
                    e.preventDefault?.()
                    void addRow()
                  }
                }}
                focusVisibleStyle={ring}
                data-testid="database-add-row-input"
              />
            </XStack>
          </YStack>
        </ScrollArea>
      )}

      <ContextMenu
        pos={rowCtx?.pos ?? null}
        onClose={() => setRowCtx(null)}
        items={
          rowCtx
            ? ([
                {
                  id: 'db-dup',
                  label: 'Duplicate row',
                  onSelect: () => duplicateRow(rowCtx.row),
                },
                {
                  id: 'db-copy-json',
                  label: 'Copy row JSON',
                  onSelect: () => {
                    try {
                      void navigator.clipboard?.writeText(JSON.stringify(rowCtx.row.cells, null, 2))
                    } catch {
                      /* ignore */
                    }
                  },
                },
                {
                  id: 'db-del',
                  label: 'Delete row',
                  danger: true,
                  dividerBefore: true,
                  onSelect: () => deleteRowIds(new Set([rowCtx.row.id])),
                },
              ] satisfies ContextMenuItem[])
            : []
        }
      />
    </YStack>
  )
}
