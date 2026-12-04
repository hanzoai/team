/**
 * Clean-room Visual Creative Editors for Hanzo Studio:
 * - DesignEditor (`.fig` Vector UI artboard with draggable frames/cards/buttons/text & SVG export)
 * - PhotoshopEditor (`.psd` Layered HTML5 Canvas raster brush/eraser/shapes & PNG export)
 * - IllustratorEditor (`.ai` Interactive SVG vector shape/path artboard & SVG export)
 *
 * Strictly zero raw color literals — reads resolved CSS custom properties from tokens.css.
 */
import { Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  Circle,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Paintbrush,
  Plus,
  RotateCcw,
  Square,
  Star,
  Trash2,
  Type,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'
import type { DesignNode, RasterLayer, StudioFile, VectorShape } from './studioStore.ts'

const SWATCH_TOKENS = [
  '--team-ink',
  '--team-hue-1',
  '--team-hue-2',
  '--team-hue-3',
  '--team-hue-4',
  '--team-hue-5',
  '--team-hue-6',
] as const

function resolveCssToken(token: string): string {
  if (!token || token === 'transparent') return 'transparent'
  if (typeof window === 'undefined') return 'currentColor'
  const val = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  return val || 'currentColor'
}

function downloadBlob(filename: string, mime: string, content: string | Blob) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 1. Design (`.fig` Vector UI Studio) */
export function DesignEditor({
  file,
  onChange,
}: {
  file: StudioFile
  onChange: (patch: Partial<StudioFile>) => void
}) {
  const nodes = file.designNodes ?? []
  const [selectedId, setSelectedId] = useState(nodes[1]?.id ?? nodes[0]?.id ?? '')
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null)
  const selected = nodes.find((n) => n.id === selectedId) ?? null

  const updateNodes = (next: DesignNode[]) => onChange({ designNodes: next })

  const addNode = (kind: DesignNode['kind']) => {
    const id = `n-${Date.now().toString(36)}`
    const count = nodes.length
    const next: DesignNode =
      kind === 'button'
        ? { id, kind, label: 'Primary Action', x: 96 + count * 14, y: 120 + count * 12, w: 144, h: 38, radius: 999, fillToken: '--team-composer-accent', textColorToken: '--team-composer-accent-ink', opacity: 1 }
        : kind === 'text'
          ? { id, kind, label: 'Heading Text', x: 96 + count * 14, y: 90 + count * 12, w: 260, h: 36, radius: 4, fillToken: 'transparent', textColorToken: '--team-ink', opacity: 1 }
          : kind === 'frame'
            ? { id, kind, label: `Frame ${count + 1}`, x: 56 + count * 16, y: 56 + count * 16, w: 420, h: 260, radius: 12, fillToken: '--team-card', textColorToken: '--team-dim', opacity: 1 }
            : { id, kind, label: `Card ${count + 1}`, x: 110 + count * 14, y: 150 + count * 12, w: 220, h: 96, radius: 10, fillToken: '--team-elevated', textColorToken: '--team-mute', opacity: 1 }
    updateNodes([...nodes, next])
    setSelectedId(id)
  }

  const exportSvg = () => {
    const body = nodes
      .map((n) => {
        const fill = resolveCssToken(n.fillToken)
        const ink = resolveCssToken(n.textColorToken)
        return `<g opacity="${n.opacity}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.radius}" fill="${fill}" stroke="${resolveCssToken('--team-border')}" /><text x="${n.x + 14}" y="${n.y + Math.min(26, n.h / 2 + 5)}" fill="${ink}" font-family="sans-serif" font-size="${n.kind === 'text' ? 20 : 13}">${n.label}</text></g>`
      })
      .join('')
    downloadBlob(
      `${file.title.replace(/\s+/g, '-').toLowerCase()}.svg`,
      'image/svg+xml',
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">${body}</svg>`,
    )
  }

  return (
    <XStack flex={1} minH={0}>
      {/* Left Layers Tree */}
      <YStack width={210} shrink={0} borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
        <XStack px={12} py={10} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
          <XStack items="center" gap={6}>
            <Layers size={13} color={paint.dim} />
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute }}>LAYERS</SizableText>
          </XStack>
          <SizableText fontSize={11} style={{ color: paint.dim }}>{nodes.length}</SizableText>
        </XStack>
        <ScrollArea flex={1}>
          <YStack p={6} gap={2}>
            {nodes.map((n) => (
              <XStack
                key={n.id}
                {...press(() => setSelectedId(n.id), n.label)}
                height={30}
                px={8}
                rounded={7}
                items="center"
                justify="space-between"
                style={{ backgroundColor: n.id === selectedId ? paint.rowActive : 'transparent' }}
                hoverStyle={n.id === selectedId ? undefined : { background: paint.rowHover }}
              >
                <SizableText fontSize={12} style={{ color: n.id === selectedId ? paint.ink : paint.mute }} numberOfLines={1}>
                  {n.label}
                </SizableText>
                <SizableText fontSize={10} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                  {n.kind}
                </SizableText>
              </XStack>
            ))}
          </YStack>
        </ScrollArea>
      </YStack>

      {/* Center Interactive Artboard */}
      <YStack flex={1} minW={0} minH={0}>
        <XStack height={42} px={14} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
          <XStack items="center" gap={6}>
            {(['frame', 'rect', 'button', 'text'] as const).map((k) => (
              <XStack
                key={k}
                {...press(() => addNode(k), `Add ${k}`)}
                height={26}
                px={9}
                gap={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <Plus size={11} color={paint.mute} />
                <SizableText fontSize={11.5} style={{ color: paint.ink, textTransform: 'capitalize' }}>{k}</SizableText>
              </XStack>
            ))}
          </XStack>
          <XStack
            {...press(exportSvg, 'Export SVG')}
            height={26}
            px={10}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
          >
            <Download size={11} color={paint.composerAccentInk} />
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>Export SVG</SizableText>
          </XStack>
        </XStack>

        <div
          style={{ flex: 1, position: 'relative', overflow: 'auto', backgroundColor: paint.ground }}
          onPointerMove={(e) => {
            if (!drag) return
            const rect = e.currentTarget.getBoundingClientRect()
            const nx = Math.max(8, Math.round(e.clientX - rect.left - drag.dx))
            const ny = Math.max(8, Math.round(e.clientY - rect.top - drag.dy))
            updateNodes(nodes.map((n) => (n.id === drag.id ? { ...n, x: nx, y: ny } : n)))
          }}
          onPointerUp={() => setDrag(null)}
        >
          {nodes.map((n) => {
            const active = n.id === selectedId
            return (
              <div
                key={n.id}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  setSelectedId(n.id)
                  const box = e.currentTarget.getBoundingClientRect()
                  setDrag({ id: n.id, dx: e.clientX - box.left, dy: e.clientY - box.top })
                }}
                style={{
                  position: 'absolute',
                  left: n.x,
                  top: n.y,
                  width: n.w,
                  height: n.h,
                  borderRadius: n.radius,
                  backgroundColor: n.fillToken === 'transparent' ? 'transparent' : `var(${n.fillToken})`,
                  color: `var(${n.textColorToken})`,
                  opacity: n.opacity,
                  border: active ? `1.5px solid var(--team-hue-1)` : `1px solid var(--team-border)`,
                  padding: n.kind === 'button' ? '0 14px' : '10px 14px',
                  display: 'flex',
                  alignItems: n.kind === 'button' ? 'center' : 'flex-start',
                  justifyContent: n.kind === 'button' ? 'center' : 'flex-start',
                  fontSize: n.kind === 'text' ? 22 : n.kind === 'button' ? 13 : 12,
                  fontWeight: n.kind === 'text' ? 700 : n.kind === 'button' ? 600 : 500,
                  cursor: 'grab',
                  userSelect: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {n.label}
              </div>
            )
          })}
        </div>
      </YStack>

      {/* Right Properties Inspector */}
      <YStack width={220} shrink={0} p={12} gap={12} borderLeftWidth={1} style={{ borderLeftColor: paint.rule }}>
        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute }}>INSPECTOR</SizableText>
        {selected ? (
          <>
            <YStack gap={4}>
              <SizableText fontSize={11} style={{ color: paint.dim }}>Label</SizableText>
              <XStack px={8} height={28} rounded={7} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                <Input
                  flex={1}
                  unstyled
                  fontSize={12}
                  color={paint.ink}
                  value={selected.label}
                  onChangeText={(v) => updateNodes(nodes.map((n) => (n.id === selected.id ? { ...n, label: v } : n)))}
                />
              </XStack>
            </YStack>
            <XStack gap={6}>
              <YStack flex={1} gap={3}>
                <SizableText fontSize={10.5} style={{ color: paint.dim }}>W</SizableText>
                <XStack px={8} height={26} rounded={6} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <Input
                    flex={1}
                    unstyled
                    fontSize={12}
                    color={paint.ink}
                    value={String(selected.w)}
                    onChangeText={(v) => updateNodes(nodes.map((n) => (n.id === selected.id ? { ...n, w: Math.max(24, Number(v) || 24) } : n)))}
                  />
                </XStack>
              </YStack>
              <YStack flex={1} gap={3}>
                <SizableText fontSize={10.5} style={{ color: paint.dim }}>H</SizableText>
                <XStack px={8} height={26} rounded={6} borderWidth={1} items="center" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <Input
                    flex={1}
                    unstyled
                    fontSize={12}
                    color={paint.ink}
                    value={String(selected.h)}
                    onChangeText={(v) => updateNodes(nodes.map((n) => (n.id === selected.id ? { ...n, h: Math.max(20, Number(v) || 20) } : n)))}
                  />
                </XStack>
              </YStack>
            </XStack>
            <YStack gap={6}>
              <SizableText fontSize={11} style={{ color: paint.dim }}>Fill Swatch</SizableText>
              <XStack flexWrap="wrap" gap={6}>
                {['--team-card', '--team-elevated', '--team-composer-accent', ...SWATCH_TOKENS.slice(1, 5)].map((tok) => (
                  <YStack
                    key={tok}
                    {...press(() => updateNodes(nodes.map((n) => (n.id === selected.id ? { ...n, fillToken: tok } : n))), tok)}
                    width={22}
                    height={22}
                    rounded={6}
                    borderWidth={selected.fillToken === tok ? 2 : 1}
                    style={{ backgroundColor: `var(${tok})`, borderColor: selected.fillToken === tok ? paint.ink : paint.border }}
                  />
                ))}
              </XStack>
            </YStack>
            <XStack
              {...press(() => {
                const next = nodes.filter((n) => n.id !== selected.id)
                updateNodes(next)
                setSelectedId(next[0]?.id ?? '')
              }, 'Delete layer')}
              height={28}
              px={10}
              gap={6}
              rounded={7}
              borderWidth={1}
              items="center"
              justify="center"
              style={{ borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <Trash2 size={12} color={paint.alert} />
              <SizableText fontSize={11.5} style={{ color: paint.alert }}>Delete Layer</SizableText>
            </XStack>
          </>
        ) : (
          <SizableText fontSize={12} style={{ color: paint.dim }}>Select a layer on the artboard.</SizableText>
        )}
      </YStack>
    </XStack>
  )
}

/** 2. Photoshop (`.psd` Layered Raster Studio) */
export function PhotoshopEditor({
  file,
  onChange,
}: {
  file: StudioFile
  onChange: (patch: Partial<StudioFile>) => void
}) {
  const layers = file.rasterLayers ?? [{ id: 'layer-1', name: 'Layer 1', visible: true, opacity: 1, dataUrl: '' }]
  const [activeLayerId, setActiveLayerId] = useState(layers[layers.length - 1]?.id ?? 'layer-1')
  const [tool, setTool] = useState<'brush' | 'eraser' | 'rect'>('brush')
  const [swatch, setSwatch] = useState<string>(SWATCH_TOKENS[0])
  const [brushSize, setBrushSize] = useState(6)
  const [history, setHistory] = useState<string[]>([])
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 })

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0]

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = resolveCssToken('--team-card')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (const layer of layers) {
      if (!layer.visible || !layer.dataUrl) continue
      const img = new window.Image()
      img.onload = () => {
        ctx.save()
        ctx.globalAlpha = layer.opacity
        ctx.drawImage(img, 0, 0)
        ctx.restore()
      }
      img.src = layer.dataUrl
    }
  }, [file.id, layers])

  const commitCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas || !activeLayer) return
    const url = canvas.toDataURL('image/png')
    setHistory((h) => [...h.slice(-10), activeLayer.dataUrl])
    onChange({
      rasterLayers: layers.map((l) => (l.id === activeLayer.id ? { ...l, dataUrl: url } : l)),
    })
  }

  const getPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    }
  }

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getPoint(e)
    drawingRef.current = { active: true, x: pt.x, y: pt.y }
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = brushSize
    ctx.strokeStyle = tool === 'eraser' ? resolveCssToken('--team-card') : resolveCssToken(swatch)
    ctx.fillStyle = resolveCssToken(swatch)
    if (tool !== 'rect') {
      ctx.beginPath()
      ctx.moveTo(pt.x, pt.y)
      ctx.lineTo(pt.x + 0.5, pt.y + 0.5)
      ctx.stroke()
    }
  }

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active || tool === 'rect') return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.beginPath()
    ctx.moveTo(drawingRef.current.x, drawingRef.current.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
    drawingRef.current.x = pt.x
    drawingRef.current.y = pt.y
  }

  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx && tool === 'rect') {
      const pt = getPoint(e)
      ctx.strokeRect(
        drawingRef.current.x,
        drawingRef.current.y,
        pt.x - drawingRef.current.x,
        pt.y - drawingRef.current.y,
      )
    }
    drawingRef.current.active = false
    commitCanvas()
  }

  const addLayer = () => {
    const next: RasterLayer = {
      id: `layer-${Date.now().toString(36)}`,
      name: `Layer ${layers.length}`,
      visible: true,
      opacity: 1,
      dataUrl: '',
    }
    onChange({ rasterLayers: [...layers, next] })
    setActiveLayerId(next.id)
  }

  const undo = () => {
    if (history.length === 0 || !activeLayer) return
    const prev = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    onChange({
      rasterLayers: layers.map((l) => (l.id === activeLayer.id ? { ...l, dataUrl: prev } : l)),
    })
  }

  const exportPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(`${file.title.replace(/\s+/g, '-').toLowerCase()}.png`, 'image/png', blob)
    })
  }

  return (
    <XStack flex={1} minH={0}>
      {/* Left Raster Toolbar */}
      <YStack width={54} shrink={0} py={10} items="center" gap={6} borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
        {(
          [
            ['brush', Paintbrush, 'Brush'],
            ['rect', Square, 'Rectangle'],
            ['eraser', Eraser, 'Eraser'],
          ] as const
        ).map(([id, Icon, label]) => (
          <YStack
            key={id}
            {...press(() => setTool(id), label)}
            width={34}
            height={34}
            rounded={8}
            items="center"
            justify="center"
            style={{ backgroundColor: tool === id ? paint.railActive : 'transparent' }}
            hoverStyle={tool === id ? undefined : { background: paint.hover }}
          >
            <Icon size={15} color={tool === id ? paint.railFgActive : paint.mute} />
          </YStack>
        ))}
        <YStack height={1} width={28} my={4} style={{ backgroundColor: paint.rule }} />
        {SWATCH_TOKENS.map((tok) => (
          <YStack
            key={tok}
            {...press(() => setSwatch(tok), tok)}
            width={20}
            height={20}
            rounded={round.pill}
            borderWidth={swatch === tok ? 2 : 1}
            style={{ backgroundColor: `var(${tok})`, borderColor: swatch === tok ? paint.ink : paint.border }}
          />
        ))}
      </YStack>

      {/* Center Canvas Stage */}
      <YStack flex={1} minW={0} minH={0}>
        <XStack height={42} px={14} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
          <XStack items="center" gap={8}>
            <SizableText fontSize={11.5} style={{ color: paint.dim }}>Size</SizableText>
            {[3, 6, 12, 20].map((sz) => (
              <XStack
                key={sz}
                {...press(() => setBrushSize(sz), `Brush ${sz}px`)}
                px={8}
                height={24}
                rounded={6}
                items="center"
                style={{ backgroundColor: brushSize === sz ? paint.rowActive : paint.elevated }}
              >
                <SizableText fontSize={11} style={{ color: paint.ink }}>{`${sz}px`}</SizableText>
              </XStack>
            ))}
            <XStack
              {...press(undo, 'Undo')}
              px={8}
              height={24}
              gap={4}
              rounded={6}
              items="center"
              opacity={history.length === 0 ? 0.45 : 1}
              style={{ backgroundColor: paint.elevated }}
            >
              <RotateCcw size={11} color={paint.mute} />
              <SizableText fontSize={11} style={{ color: paint.ink }}>Undo</SizableText>
            </XStack>
          </XStack>
          <XStack
            {...press(exportPng, 'Export PNG')}
            height={26}
            px={10}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
          >
            <Download size={11} color={paint.composerAccentInk} />
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>Export PNG</SizableText>
          </XStack>
        </XStack>

        <YStack flex={1} items="center" justify="center" p={20} style={{ backgroundColor: paint.ground }}>
          <canvas
            ref={canvasRef}
            width={760}
            height={460}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={onUp}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              borderRadius: 10,
              border: '1px solid var(--team-border)',
              cursor: tool === 'eraser' ? 'cell' : 'crosshair',
              touchAction: 'none',
            }}
            data-testid="photoshop-canvas"
          />
        </YStack>
      </YStack>

      {/* Right Layers Stack */}
      <YStack width={210} shrink={0} borderLeftWidth={1} style={{ borderLeftColor: paint.rule }}>
        <XStack px={12} py={10} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
          <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute }}>PSD LAYERS</SizableText>
          <XStack {...press(addLayer, 'Add layer')} width={22} height={22} rounded={6} items="center" justify="center" hoverStyle={{ background: paint.hover }}>
            <Plus size={13} color={paint.ink} />
          </XStack>
        </XStack>
        <YStack p={6} gap={3}>
          {[...layers].reverse().map((l) => (
            <XStack
              key={l.id}
              {...press(() => setActiveLayerId(l.id), l.name)}
              height={32}
              px={8}
              rounded={7}
              items="center"
              justify="space-between"
              style={{ backgroundColor: l.id === activeLayerId ? paint.rowActive : 'transparent' }}
            >
              <SizableText fontSize={12} style={{ color: paint.ink }} numberOfLines={1}>{l.name}</SizableText>
              <XStack
                {...press(() => {
                  onChange({
                    rasterLayers: layers.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)),
                  })
                }, 'Toggle visibility')}
                width={22}
                height={22}
                items="center"
                justify="center"
              >
                {l.visible ? <Eye size={12} color={paint.mute} /> : <EyeOff size={12} color={paint.dim} />}
              </XStack>
            </XStack>
          ))}
        </YStack>
      </YStack>
    </XStack>
  )
}

/** 3. Illustrator (`.ai` Vector Path & Shapes Studio) */
export function IllustratorEditor({
  file,
  onChange,
}: {
  file: StudioFile
  onChange: (patch: Partial<StudioFile>) => void
}) {
  const shapes = file.vectorShapes ?? []
  const [selectedId, setSelectedId] = useState(shapes[0]?.id ?? '')
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null)
  const selected = shapes.find((s) => s.id === selectedId) ?? null

  const updateShapes = (next: VectorShape[]) => onChange({ vectorShapes: next })

  const addShape = (kind: VectorShape['kind']) => {
    const id = `s-${Date.now().toString(36)}`
    const idx = shapes.length
    const next: VectorShape = {
      id,
      kind,
      label: `${kind} ${idx + 1}`,
      x: 100 + idx * 24,
      y: 90 + idx * 18,
      w: kind === 'text' ? 160 : 110,
      h: kind === 'text' ? 36 : 110,
      strokeToken: SWATCH_TOKENS[idx % SWATCH_TOKENS.length],
      fillToken: 'transparent',
      strokeWidth: 2,
    }
    updateShapes([...shapes, next])
    setSelectedId(id)
  }

  const exportSvg = () => {
    const svgShapes = shapes
      .map((s) => {
        const stroke = resolveCssToken(s.strokeToken)
        const fill = resolveCssToken(s.fillToken)
        if (s.kind === 'circle') {
          return `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${s.strokeWidth}" />`
        }
        if (s.kind === 'text') {
          return `<text x="${s.x}" y="${s.y + 24}" fill="${stroke}" font-family="sans-serif" font-size="22">${s.label}</text>`
        }
        return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${s.strokeWidth}" />`
      })
      .join('')
    downloadBlob(
      `${file.title.replace(/\s+/g, '-').toLowerCase()}.svg`,
      'image/svg+xml',
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">${svgShapes}</svg>`,
    )
  }

  return (
    <YStack flex={1} minH={0}>
      <XStack height={42} px={14} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <XStack items="center" gap={6}>
          {(
            [
              ['rect', Square, 'Rect'],
              ['circle', Circle, 'Ellipse'],
              ['star', Star, 'Star'],
              ['text', Type, 'Text'],
            ] as const
          ).map(([k, Icon, label]) => (
            <XStack
              key={k}
              {...press(() => addShape(k), `Add ${label}`)}
              height={26}
              px={9}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <Icon size={11} color={paint.mute} />
              <SizableText fontSize={11.5} style={{ color: paint.ink }}>{label}</SizableText>
            </XStack>
          ))}
        </XStack>
        <XStack items="center" gap={8}>
          {selected
            ? SWATCH_TOKENS.slice(0, 5).map((tok) => (
                <YStack
                  key={tok}
                  {...press(() => updateShapes(shapes.map((s) => (s.id === selected.id ? { ...s, strokeToken: tok } : s))), tok)}
                  width={18}
                  height={18}
                  rounded={round.pill}
                  borderWidth={selected.strokeToken === tok ? 2 : 1}
                  style={{ backgroundColor: `var(${tok})`, borderColor: selected.strokeToken === tok ? paint.ink : paint.border }}
                />
              ))
            : null}
          <XStack
            {...press(exportSvg, 'Export SVG')}
            height={26}
            px={10}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
          >
            <Download size={11} color={paint.composerAccentInk} />
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>Export SVG</SizableText>
          </XStack>
        </XStack>
      </XStack>

      <div
        style={{ flex: 1, position: 'relative', overflow: 'hidden', backgroundColor: paint.ground }}
        onPointerMove={(e) => {
          if (!drag) return
          const rect = e.currentTarget.getBoundingClientRect()
          const nx = Math.max(10, Math.round(e.clientX - rect.left - drag.dx))
          const ny = Math.max(10, Math.round(e.clientY - rect.top - drag.dy))
          updateShapes(shapes.map((s) => (s.id === drag.id ? { ...s, x: nx, y: ny } : s)))
        }}
        onPointerUp={() => setDrag(null)}
      >
        <svg width="100%" height="100%" style={{ display: 'block' }}>
          {shapes.map((s) => {
            const active = s.id === selectedId
            const stroke = `var(${s.strokeToken})`
            const fill = s.fillToken === 'transparent' ? 'transparent' : `var(${s.fillToken})`
            const onDown = (e: React.PointerEvent) => {
              e.stopPropagation()
              setSelectedId(s.id)
              const svgEl = (e.currentTarget as SVGElement).ownerSVGElement
              if (!svgEl) return
              const svgRect = svgEl.getBoundingClientRect()
              setDrag({ id: s.id, dx: e.clientX - svgRect.left - s.x, dy: e.clientY - svgRect.top - s.y })
            }
            if (s.kind === 'circle') {
              return (
                <ellipse
                  key={s.id}
                  cx={s.x + s.w / 2}
                  cy={s.y + s.h / 2}
                  rx={s.w / 2}
                  ry={s.h / 2}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={active ? s.strokeWidth + 1 : s.strokeWidth}
                  style={{ cursor: 'grab' }}
                  onPointerDown={onDown}
                />
              )
            }
            if (s.kind === 'star') {
              const cx = s.x + s.w / 2
              const cy = s.y + s.h / 2
              const r1 = s.w / 2
              const r2 = s.w / 4.2
              const pts = Array.from({ length: 10 }, (_, i) => {
                const a = (Math.PI / 5) * i - Math.PI / 2
                const r = i % 2 === 0 ? r1 : r2
                return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`
              }).join(' ')
              return (
                <polygon
                  key={s.id}
                  points={pts}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={active ? s.strokeWidth + 1 : s.strokeWidth}
                  style={{ cursor: 'grab' }}
                  onPointerDown={onDown}
                />
              )
            }
            if (s.kind === 'text') {
              return (
                <text
                  key={s.id}
                  x={s.x}
                  y={s.y + 24}
                  fill={stroke}
                  fontSize={22}
                  fontWeight={600}
                  style={{ cursor: 'grab', userSelect: 'none' }}
                  onPointerDown={onDown}
                >
                  {s.label}
                </text>
              )
            }
            return (
              <rect
                key={s.id}
                x={s.x}
                y={s.y}
                width={s.w}
                height={s.h}
                rx={10}
                fill={fill}
                stroke={stroke}
                strokeWidth={active ? s.strokeWidth + 1 : s.strokeWidth}
                style={{ cursor: 'grab' }}
                onPointerDown={onDown}
              />
            )
          })}
        </svg>
      </div>
    </YStack>
  )
}
