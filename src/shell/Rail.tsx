/**
 * COL 1 — Unified Icon-Only Surface Rail (`48px`, obsidian floating-pane geometry)
 *
 * Top:     `+` Quick Create menu, `Search` (⌘K omnibox)
 * Center:  All primary workspace surfaces (Home, Inbox, Chat, Tasks, Docs,
 *          Calendar, Calls & HQ, CRM, Memory, Bots) — crisp white active pill
 * Bottom:  Org switcher (`H`/`L`/`Z`/`S` + cross-app links), Shortcuts (`?`), Settings
 */
import { Popover, Separator } from '@hanzo/gui'
import { SizableText, Tooltip, TooltipContent, TooltipTrigger, XStack, YStack } from '@hanzo/ui'
import {
  Check,
  HelpCircle,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
} from '@hanzogui/lucide-icons-2'
import { useState } from 'react'
import { useLocation } from 'react-router'

import { useNeedsYouCount } from '~/inbox/pulseStore.ts'
import { openSettingsModal } from '~/settings/SettingsModal.tsx'
import { paint, ring, round } from '~/theme/theme.ts'
import { selectGuildOrg, useWorkspace } from '~/workspace/store.ts'
import type { RailAccountMenuProps } from './BusinessHeader.tsx'
import { openConnectModal } from './ConnectOrgModal.tsx'
import { openCreateModal } from './CreateModal.tsx'
import { RAIL, STEP } from './measure.ts'
import { press, trigger } from './press.ts'
import { SURFACES, surfaceAt } from './surfaces.ts'
import { TEAM_CROSS_APPS } from './unified.ts'

export type RailProps = {
  notices?: boolean
  onNotices?: () => void
  onSurface: (path: string) => void
  onShortcuts?: () => void
  account?: RailAccountMenuProps
}

/** Official 7-path `@hanzo/logo` mark */
export function HanzoLogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 67 67" fill="none" aria-hidden="true">
      <path d="M22.21 67V44.6369H0V67H22.21Z" fill="currentColor" />
      <path d="M0 44.6369L22.21 46.8285V44.6369H0Z" fill="currentColor" fillOpacity="0.65" />
      <path d="M66.7038 22.3184H22.2534L0.0878906 44.6367H44.4634L66.7038 22.3184Z" fill="currentColor" />
      <path d="M22.21 0H0V22.3184H22.21V0Z" fill="currentColor" />
      <path d="M66.7198 0H44.5098V22.3184H66.7198V0Z" fill="currentColor" />
      <path d="M66.6753 22.3185L44.5098 20.0822V22.3185H66.6753Z" fill="currentColor" fillOpacity="0.65" />
      <path d="M66.7198 67V44.6369H44.5098V67H66.7198Z" fill="currentColor" />
    </svg>
  )
}

const PRIMARY_IDS = ['home', 'inbox', 'activity', 'briefing', 'schedule', 'chat', 'tracker', 'agents'] as const
const PRIMARY_SURFACES = PRIMARY_IDS.map((id) => SURFACES.find((s) => s.id === id)).filter(
  (s): s is (typeof SURFACES)[number] => Boolean(s),
)
const MORE_SURFACES = SURFACES.filter((s) => !(PRIMARY_IDS as readonly string[]).includes(s.id) && s.id !== 'bots')

export const Rail = ({ onSurface, onShortcuts, account }: RailProps) => {
  const { pathname } = useLocation()
  const { orgs, activeOrgId } = useWorkspace()
  const needsYouCount = useNeedsYouCount()
  const [orgOpen, setOrgOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const currentSurface = surfaceAt(pathname)
  const moreActive = Boolean(currentSurface && MORE_SURFACES.some((s) => s.id === currentSurface.id))
  const activeOrg = orgs.find((o) => o.id === activeOrgId) ?? orgs[0]
  const userInitials = (account?.user?.name || 'H')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'H'

  const openOmnibox = () => {
    openCreateModal({ searchMode: true })
  }

  return (
    <YStack
      width={RAIL}
      shrink={0}
      height="100%"
      items="center"
      justify="space-between"
      py={8}
      style={{ backgroundColor: paint.rail }}
      data-parity-key="shell.rail"
      data-testid="guild-org-rail"
    >
      {/* Top: Create Spotlight (+) & Search (⌘K), then Primary Surface Icons */}
      <YStack items="center" width={RAIL} gap={4}>
        {/* Create Spotlight (+) */}
        <Tooltip>
          <TooltipTrigger>
            <YStack
              {...press(() => openCreateModal(), 'Create new document, design, sheet, or file')}
              width={STEP}
              height={STEP}
              rounded={10}
              items="center"
              justify="center"
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="rail-quick-new"
            >
              <Plus size={17} color={paint.railFg} />
            </YStack>
          </TooltipTrigger>
          <TooltipContent>Create new (+)</TooltipContent>
        </Tooltip>

        {/* Search (⌘K) */}
        <Tooltip>
          <TooltipTrigger>
            <YStack
              {...press(openOmnibox, 'Search or ask anything (⌘K)')}
              width={STEP}
              height={STEP}
              rounded={10}
              items="center"
              justify="center"
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="rail-search-trigger"
            >
              <Search size={16} color={paint.railFg} />
            </YStack>
          </TooltipTrigger>
          <TooltipContent>Search · ⌘K</TooltipContent>
        </Tooltip>

        <YStack width={22} height={1} my={4} style={{ backgroundColor: paint.rule }} />

        {/* Surface Navigation Icons */}
        <YStack items="center" width={RAIL} gap={3} data-parity-key="shell.surfaces">
          {PRIMARY_SURFACES.map((surface) => {
            const Icon = surface.icon
            const active = currentSurface?.id === surface.id
            return (
              <Tooltip key={surface.id}>
                <TooltipTrigger>
                  <YStack
                    {...press(() => onSurface(surface.path), surface.label)}
                    width={STEP}
                    height={STEP}
                    rounded={10}
                    items="center"
                    justify="center"
                    position="relative"
                    style={{
                      backgroundColor: active ? paint.railActive : 'transparent',
                      color: active ? paint.railFgActive : paint.railFg,
                    }}
                    hoverStyle={active ? undefined : { background: paint.hover }}
                    focusVisibleStyle={ring}
                    data-testid={surface.id === 'home' ? 'guild-rail-home' : `rail-surface-${surface.id}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={17} color={active ? paint.railFgActive : paint.railFg} />
                    {surface.id === 'inbox' && needsYouCount !== undefined && needsYouCount > 0 ? (
                      <YStack
                        position="absolute"
                        t={2}
                        r={1}
                        minW={15}
                        height={15}
                        px={3}
                        rounded={round.pill}
                        items="center"
                        justify="center"
                        style={{ backgroundColor: paint.composerAccent }}
                        data-testid="rail-inbox-needs-you-badge"
                      >
                        <SizableText fontSize={9} fontWeight="700" style={{ color: paint.composerAccentInk }}>
                          {needsYouCount > 99 ? '99+' : String(needsYouCount)}
                        </SizableText>
                      </YStack>
                    ) : null}
                  </YStack>
                </TooltipTrigger>
                <TooltipContent>
                  {surface.id === 'inbox' && needsYouCount !== undefined
                    ? `${surface.label} (${needsYouCount})`
                    : surface.label}
                </TooltipContent>
              </Tooltip>
            )
          })}

          {/* Overflow (`···`) — Inbox, Databases, Calls, CRM, Office, Memory, People */}
          <Popover open={moreOpen} onOpenChange={setMoreOpen} placement="right-start" allowFlip stayInFrame>
            <Popover.Trigger asChild>
              <YStack
                {...trigger('More workspaces')}
                width={STEP}
                height={STEP}
                rounded={10}
                items="center"
                justify="center"
                position="relative"
                style={{
                  backgroundColor: moreActive ? paint.railActive : 'transparent',
                  color: moreActive ? paint.railFgActive : paint.railFg,
                }}
                hoverStyle={moreActive ? undefined : { background: paint.hover }}
                focusVisibleStyle={ring}
                data-testid="rail-surface-more"
              >
                <MoreHorizontal size={17} color={moreActive ? paint.railFgActive : paint.railFg} />
              </YStack>
            </Popover.Trigger>
            <Popover.Content
              role="menu"
              borderWidth={1}
              rounded={10}
              p={6}
              width={200}
              style={{ backgroundColor: paint.card, borderColor: paint.border, zIndex: 100000 }}
            >
              <YStack gap={2} width="100%">
                {MORE_SURFACES.map((surface) => {
                  const Icon = surface.icon
                  const active = currentSurface?.id === surface.id
                  return (
                    <XStack
                      key={surface.id}
                      {...press(() => {
                        setMoreOpen(false)
                        onSurface(surface.path)
                      }, surface.label)}
                      px={8}
                      py={6}
                      rounded={7}
                      items="center"
                      justify="space-between"
                      style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
                      hoverStyle={{ background: paint.rowHover }}
                      data-testid={`rail-surface-${surface.id}`}
                    >
                      <XStack items="center" gap={8}>
                        <Icon size={14} color={active ? paint.ink : paint.mute} />
                        <SizableText fontSize={12.5} fontWeight={active ? '600' : '400'} style={{ color: paint.ink }}>
                          {surface.label}
                        </SizableText>
                      </XStack>
                      {surface.id === 'inbox' && needsYouCount !== undefined && needsYouCount > 0 ? (
                        <SizableText fontSize={11} fontWeight="600" style={{ color: paint.speaking }}>
                          {needsYouCount}
                        </SizableText>
                      ) : null}
                    </XStack>
                  )
                })}
              </YStack>
            </Popover.Content>
          </Popover>
        </YStack>
      </YStack>

      {/* Bottom: Org Switcher, Shortcuts, Settings/Profile (zero duplicate sidebar toggle) */}
      <YStack items="center" width={RAIL} gap={4} data-parity-key="shell.orgs">

        {/* Organization & Cross-App Switcher */}
        <Popover open={orgOpen} onOpenChange={setOrgOpen} placement="right-end" allowFlip stayInFrame>
          <Popover.Trigger asChild>
            <YStack
              {...trigger('Switch organization or Hanzo app')}
              width={STEP}
              height={STEP}
              rounded={10}
              items="center"
              justify="center"
              borderWidth={1}
              style={{ backgroundColor: paint.elevated, borderColor: paint.border, color: paint.ink }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="guild-org-switcher"
            >
              {activeOrg?.letter ? (
                <SizableText fontSize={12} fontWeight="700" style={{ color: paint.ink }}>
                  {activeOrg.letter}
                </SizableText>
              ) : (
                <HanzoLogoMark size={15} />
              )}
            </YStack>
          </Popover.Trigger>
          <Popover.Content
            role="menu"
            borderWidth={1}
            rounded={10}
            p={8}
            width={230}
            style={{ backgroundColor: paint.card, borderColor: paint.border, zIndex: 100000 }}
          >
            <YStack gap={4} width="100%">
              <SizableText px={6} py={2} fontSize={10.5} fontWeight="600" style={{ color: paint.dim }}>
                ORGANIZATIONS (X-ORG-ID)
              </SizableText>
              {orgs.map((org) => {
                const active = org.id === activeOrgId
                return (
                  <XStack
                    key={org.id}
                    {...press(() => {
                      setOrgOpen(false)
                      selectGuildOrg(org.id)
                      account?.onSelectOrg?.(org.id)
                    }, org.name)}
                    px={8}
                    py={6}
                    rounded={6}
                    items="center"
                    justify="space-between"
                    style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
                    hoverStyle={{ background: paint.rowHover }}
                    data-testid={`guild-org-${org.id}`}
                  >
                    <XStack items="center" gap={8}>
                      <YStack
                        width={20}
                        height={20}
                        rounded={6}
                        items="center"
                        justify="center"
                        style={{ backgroundColor: paint.elevated, borderWidth: 1, borderColor: paint.border }}
                      >
                        <SizableText fontSize={10.5} fontWeight="700" style={{ color: paint.ink }}>
                          {org.letter}
                        </SizableText>
                      </YStack>
                      <SizableText fontSize={12.5} fontWeight={active ? '600' : '400'} style={{ color: paint.ink }}>
                        {org.name}
                      </SizableText>
                    </XStack>
                    {active ? <Check size={13} color={paint.ink} /> : null}
                  </XStack>
                )
              })}
              <XStack
                {...press(() => {
                  setOrgOpen(false)
                  if (account?.onConnectOrg) account.onConnectOrg()
                  else openConnectModal('connect')
                }, 'Create or join organization')}
                px={8}
                py={6}
                rounded={6}
                gap={7}
                items="center"
                hoverStyle={{ background: paint.rowHover }}
                data-testid="guild-org-add"
              >
                <Plus size={13} color={paint.mute} />
                <SizableText fontSize={12} style={{ color: paint.mute }}>
                  Add organization
                </SizableText>
              </XStack>

              <Separator borderColor={paint.rule} my={4} />

              <SizableText px={6} py={2} fontSize={10.5} fontWeight="600" style={{ color: paint.dim }}>
                HANZO ECOSYSTEM
              </SizableText>
              <XStack flexWrap="wrap" gap={4} px={4}>
                {TEAM_CROSS_APPS.map((item) => (
                  <XStack
                    key={item.id}
                    {...press(() => {
                      setOrgOpen(false)
                      if (item.internalPath) onSurface(item.internalPath)
                      else window.open(item.href, '_blank', 'noopener,noreferrer')
                    }, `Open ${item.label}`)}
                    px={8}
                    py={4}
                    rounded={6}
                    borderWidth={1}
                    style={{ borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                      {item.label}
                    </SizableText>
                  </XStack>
                ))}
              </XStack>
            </YStack>
          </Popover.Content>
        </Popover>

        {onShortcuts ? (
          <Tooltip>
            <TooltipTrigger>
              <YStack
                {...press(onShortcuts, 'Keyboard shortcuts (⌘/)')}
                width={STEP}
                height={STEP}
                rounded={10}
                items="center"
                justify="center"
                hoverStyle={{ background: paint.hover }}
                focusVisibleStyle={ring}
              >
                <HelpCircle size={16} color={paint.railFg} />
              </YStack>
            </TooltipTrigger>
            <TooltipContent>Shortcuts · ⌘/</TooltipContent>
          </Tooltip>
        ) : null}

        {/* Settings + User Badge */}
        <Tooltip>
          <TooltipTrigger>
            <YStack
              {...press(() => openSettingsModal('general'), 'Settings (⌘,)')}
              width={STEP}
              height={STEP}
              rounded={10}
              items="center"
              justify="center"
              position="relative"
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="rail-settings-trigger"
            >
              <Settings size={16} color={paint.railFg} />
              <YStack
                position="absolute"
                b={2}
                r={2}
                px={3}
                height={13}
                rounded={round.pill}
                items="center"
                justify="center"
                style={{ backgroundColor: paint.railActive }}
              >
                <SizableText fontSize={8} fontWeight="700" style={{ color: paint.railFgActive }}>
                  {userInitials}
                </SizableText>
              </YStack>
            </YStack>
          </TooltipTrigger>
          <TooltipContent>Settings · ⌘,</TooltipContent>
        </Tooltip>
      </YStack>
    </YStack>
  )
}
