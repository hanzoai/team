/**
 * Hanzo 2D Canvas Workspace (`/canvas`)
 *
 * Clean-room spatial board for visual thinking with draggable cards and
 * bidirectional links to tasks, docs, and channels over native Go `/v1/kv/team/canvas-default`.
 */
import { Input, SizableText, XStack, YStack } from '@hanzo/ui'
import { Columns2, FileText, Hash, Layers, Minus, Plus, StickyNote } from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'
import { toggleSplitAgentPane, useWorkspace } from '~/workspace/store.ts'

export interface CanvasNode {
  id: string
  kind: 'note' | 'doc' | 'channel' | 'task'
  title: string
  body?: string
  targetPath?: string
  x: number
  y: number
}

export interface CanvasEdge {
  from: string
  to: string
}

export function CanvasWorkspace() {
  const navigate = useNavigate()
  const { channels, spaces } = useWorkspace()
  const [nodes, setNodes] = useState<CanvasNode[]>([])
  const [edges, setEdges] = useState<CanvasEdge[]>([])
  const [zoom, setZoom] = useState(1)
  const [newTitle, setNewTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const dragging = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null)

  const loadCanvas = useCallback(async () => {
    setLoading(true)
    try {
      const entry = await call<{ value?: string; nodes?: CanvasNode[]; edges?: CanvasEdge[] }>(v1('kv/team/canvas-default'))
      const parsed = typeof entry?.value === 'string' && entry.value ? JSON.parse(entry.value) as { nodes?: CanvasNode[]; edges?: CanvasEdge[] } : entry
      setNodes(Array.isArray(parsed?.nodes) ? parsed.nodes : [])
      setEdges(Array.isArray(parsed?.edges) ? parsed.edges : [])
    } catch {
      setNodes([])
      setEdges([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadCanvas()
  }, [loadCanvas])

  const persist = useCallback(async (nextNodes: CanvasNode[], nextEdges: CanvasEdge[]) => {
    try {
      await call(v1('kv/team/canvas-default'), {
        method: 'PUT',
        body: JSON.stringify({
          bucket: 'team',
          key: 'canvas-default',
          value: JSON.stringify({ nodes: nextNodes, edges: nextEdges }),
        }),
      })
    } catch {
      /* local optimistic state preserved */
    }
  }, [])

  const addNode = (kind: CanvasNode['kind'], title: string, body?: string, targetPath?: string) => {
    const idx = nodes.length
    const node: CanvasNode = {
      id: `node-${Date.now()}-${idx}`,
      kind,
      title,
      body,
      targetPath,
      x: 80 + (idx % 3) * 280,
      y: 70 + Math.floor(idx / 3) * 180,
    }
    const nextNodes = [...nodes, node]
    const nextEdges = nodes.length > 0 ? [...edges, { from: nodes[nodes.length - 1]!.id, to: node.id }] : edges
    setNodes(nextNodes)
    setEdges(nextEdges)
    void persist(nextNodes, nextEdges)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragging.current
    if (!d) return
    const dx = (e.clientX - d.startX) / zoom
    const dy = (e.clientY - d.startY) / zoom
    setNodes((prev) => prev.map((n) => (n.id === d.id ? { ...n, x: Math.round(d.origX + dx), y: Math.round(d.origY + dy) } : n)))
  }

  const onPointerUp = () => {
    if (!dragging.current) return
    dragging.current = null
    void persist(nodes, edges)
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="canvas-workspace">
      {/* Header Toolbar */}
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={8}>
          <Layers size={15} color={paint.ink} />
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
            Canvas
          </SizableText>
          <SizableText fontSize={12} style={{ color: paint.dim }}>
            {`${nodes.length} ${nodes.length === 1 ? 'card' : 'cards'}`}
          </SizableText>
        </XStack>

        <XStack items="center" gap={6}>
          <XStack width={170} height={28} px={9} rounded={round.pill} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <Input
              flex={1}
              unstyled
              fontSize={12}
              color={paint.ink}
              placeholder="New sticky note…"
              value={newTitle}
              onChangeText={setNewTitle}
              onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                if (e.key === 'Enter' && newTitle.trim()) {
                  e.preventDefault?.()
                  addNode('note', newTitle.trim())
                  setNewTitle('')
                }
              }}
            />
          </XStack>
          <XStack
            {...press(() => {
              const t = newTitle.trim() || 'Idea card'
              addNode('note', t)
              setNewTitle('')
            }, 'Add sticky note')}
            height={28}
            px={10}
            gap={5}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            data-testid="canvas-add-note"
          >
            <StickyNote size={12} color={paint.mute} />
            <SizableText fontSize={12} style={{ color: paint.ink }}>+ Note</SizableText>
          </XStack>

          {channels[0] ? (
            <XStack
              {...press(() => addNode('channel', `#${channels[0]!.name}`, channels[0]!.topic, `/chat/${channels[0]!.id}`), 'Embed channel')}
              height={28}
              px={10}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <Hash size={12} color={paint.mute} />
              <SizableText fontSize={12} style={{ color: paint.ink }}>+ Channel</SizableText>
            </XStack>
          ) : null}

          {spaces[0] ? (
            <XStack
              {...press(() => addNode('doc', spaces[0]!.title, spaces[0]!.teamspace, `/spaces/${spaces[0]!.id}`), 'Embed doc')}
              height={28}
              px={10}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <FileText size={12} color={paint.mute} />
              <SizableText fontSize={12} style={{ color: paint.ink }}>+ Doc</SizableText>
            </XStack>
          ) : null}

          <XStack items="center" gap={2} px={4} height={28} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
            <XStack {...press(() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(1))), 'Zoom out')} px={5}><Minus size={12} color={paint.mute} /></XStack>
            <SizableText fontSize={11} style={{ color: paint.mute }}>{`${Math.round(zoom * 100)}%`}</SizableText>
            <XStack {...press(() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(1))), 'Zoom in')} px={5}><Plus size={12} color={paint.mute} /></XStack>
          </XStack>

          <XStack
            {...press(() => toggleSplitAgentPane(), 'Ask Agent')}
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

      {/* Interactive 2D Board Surface */}
      <YStack
        flex={1}
        minH={0}
        position="relative"
        overflow="hidden"
        style={{ backgroundColor: paint.ground }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {loading ? (
          <YStack flex={1} items="center" justify="center">
            <SizableText fontSize={13} style={{ color: paint.dim }}>Loading canvas…</SizableText>
          </YStack>
        ) : nodes.length === 0 ? (
          <YStack flex={1} items="center" justify="center" gap={6}>
            <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>Blank canvas</SizableText>
            <SizableText fontSize={12} style={{ color: paint.dim }}>Add notes or embed live docs, tasks, and channels above, then drag to arrange.</SizableText>
          </YStack>
        ) : (
          <div style={{ position: 'relative', width: '100%', height: '100%', transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
            {/* Connector SVG Layer */}
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              {edges.map((edge, i) => {
                const a = nodes.find((n) => n.id === edge.from)
                const b = nodes.find((n) => n.id === edge.to)
                if (!a || !b) return null
                return (
                  <line
                    key={i}
                    x1={a.x + 115}
                    y1={a.y + 44}
                    x2={b.x + 115}
                    y2={b.y + 44}
                    stroke="var(--team-border)"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                )
              })}
            </svg>

            {/* Draggable Spatial Cards */}
            {nodes.map((node) => (
              <div
                key={node.id}
                onPointerDown={(e) => {
                  dragging.current = { id: node.id, startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y }
                }}
                style={{
                  position: 'absolute',
                  left: node.x,
                  top: node.y,
                  width: 230,
                  cursor: 'grab',
                }}
              >
                <YStack
                  p={12}
                  gap={6}
                  rounded={12}
                  borderWidth={1}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  data-testid={`canvas-node-${node.id}`}
                >
                  <XStack items="center" justify="space-between">
                    <SizableText fontSize={10.5} fontWeight="700" style={{ color: paint.dim, textTransform: 'uppercase' }}>
                      {node.kind}
                    </SizableText>
                    {node.targetPath ? (
                      <XStack {...press(() => navigate(node.targetPath!), `Open ${node.title}`)}>
                        <SizableText fontSize={11} fontWeight="600" style={{ color: paint.ink }}>Open →</SizableText>
                      </XStack>
                    ) : null}
                  </XStack>
                  <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>
                    {node.title}
                  </SizableText>
                  {node.body ? (
                    <SizableText fontSize={12} style={{ color: paint.mute }} numberOfLines={3}>
                      {node.body}
                    </SizableText>
                  ) : null}
                </YStack>
              </div>
            ))}
          </div>
        )}
      </YStack>
    </YStack>
  )
}
