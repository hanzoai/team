/**
 * Reusable Obsidian Right-Click Context Menu
 *
 * Viewport-clamped floating menu triggered by native `onContextMenu` across
 * browser tabs, sidebar items, database rows, and mail rows.
 */
import { SizableText, XStack, YStack } from '@hanzo/ui'
import { useEffect } from 'react'

import { paint, round } from '~/theme/theme.ts'
import { press } from './press.ts'

export interface ContextMenuItem {
  id: string
  label: string
  shortcut?: string
  danger?: boolean
  dividerBefore?: boolean
  onSelect: () => void
}

export interface ContextMenuPosition {
  x: number
  y: number
}

export function ContextMenu({
  pos,
  items,
  onClose,
}: {
  pos: ContextMenuPosition | null
  items: readonly ContextMenuItem[]
  onClose: () => void
}) {
  useEffect(() => {
    if (!pos) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onPointer = () => onClose()
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onPointer)
    window.addEventListener('scroll', onPointer, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', onPointer)
      window.removeEventListener('scroll', onPointer, true)
    }
  }, [pos, onClose])

  if (!pos || items.length === 0) return null

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900
  const menuW = 204
  const menuH = Math.min(340, items.length * 32 + 16)
  const left = Math.max(8, Math.min(pos.x, vw - menuW - 8))
  const top = Math.max(8, Math.min(pos.y, vh - menuH - 8))

  return (
    <YStack
      position="fixed"
      t={top}
      l={left}
      width={menuW}
      p={5}
      rounded={10}
      borderWidth={1}
      gap={2}
      style={{
        backgroundColor: paint.card,
        borderColor: paint.border,
        boxShadow: '0 16px 40px var(--team-shadow-deep)',
        zIndex: 100001,
      }}
      onClick={(e: { stopPropagation?: () => void }) => e.stopPropagation?.()}
      data-testid="hanzo-context-menu"
      role="menu"
    >
      {items.map((item) => (
        <YStack key={item.id} gap={2}>
          {item.dividerBefore ? <YStack height={1} my={3} style={{ backgroundColor: paint.rule }} /> : null}
          <XStack
            {...press(() => {
              onClose()
              item.onSelect()
            }, item.label)}
            height={28}
            px={9}
            rounded={round.field}
            items="center"
            justify="space-between"
            hoverStyle={{ background: paint.rowHover }}
            data-testid={`ctx-item-${item.id}`}
          >
            <SizableText
              fontSize={12.5}
              style={{ color: item.danger ? paint.alert : paint.ink }}
              numberOfLines={1}
            >
              {item.label}
            </SizableText>
            {item.shortcut ? (
              <SizableText fontSize={10.5} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                {item.shortcut}
              </SizableText>
            ) : null}
          </XStack>
        </YStack>
      ))}
    </YStack>
  )
}
