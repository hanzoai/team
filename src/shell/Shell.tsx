/**
 * THE 4-COLUMN SHELL: Discord × Mattermost × Hanzo v8.8 (v1.1.1 Unified)
 *
 *   Top:   38px `#000000` Frameless Desktop Bar + Centered `#141414` Omnibox (`Ctrl+K`) + `⚙`
 *   Col 1: 56px `#000000` Guild / Organization Rail (`H` Hanzo, `L` Lux, `Z` Zoo, `S` Science)
 *   Col 2: 216px | 248px | 288px `#0c0c0c` Unified Channel, Voice & Workspace Sidebar + User Dock
 *   Col 3: Fluid `#090909` Main Stage (`#engineering`, `Home`, `Office`, `Work`, `Inbox`, `Spaces`, `Memory`)
 *   Col 4: 296px `#0c0c0c` Right Contextual Pane (Mattermost `Thread` RHS ↔ `Workforce` Roster)
 */
import { Separator } from '@hanzo/gui'
import { Screen, Sheet, SheetContent, SizableText, XStack, YStack } from '@hanzo/ui'
import { PanelLeft } from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { isMacDesktop } from '~/data/desktop.ts'
import { useSession } from '~/data/session.tsx'
import { useSpace } from '~/data/space.tsx'
import { openSettingsModal, SettingsModal, type SettingsTab } from '~/settings/SettingsModal.tsx'
import { sidebarWidthPxFor, useTeamSettings } from '~/settings/preferences.ts'
import { paint, ring, round, rung } from '~/theme/theme.ts'
import { toggleRightThreadPane, toggleSplitAgentPane, useWorkspace } from '~/workspace/store.ts'
import { useHomeChats } from '~/workspaces/homeChatStore.ts'
import { useStudioFiles } from '~/workspaces/studioStore.ts'
import { BusinessHeader } from './BusinessHeader.tsx'
import { ConnectOrgModal, openConnectModal } from './ConnectOrgModal.tsx'
import { CreateModal } from './CreateModal.tsx'
import { INLINE_ASIDE, INLINE_NAV, PAD, PANE_ROUND, SEAM } from './measure.ts'
import { hydrateWorkspaceMods, registerGlobalModApi } from './modsStore.ts'
import { press } from './press.ts'
import { Rail } from './Rail.tsx'
import { RightPane } from './RightPane.tsx'
import { surfaceAt } from './surfaces.ts'
import { closeTab, openNewTab, syncTabWithLocation, useWorkspaceTabs, type TabIconKind } from './tabsStore.ts'
import { matchTeamShortcut, TEAM_SHORTCUTS } from './unified.ts'
import { UnifiedSidebar } from './UnifiedSidebar.tsx'
import { useWidth } from './useWidth.ts'

export type ShellProps = {
  nav?: ReactNode
  children: ReactNode
  aside?: ReactNode
}

const VIEW_SHORTCUT_PATHS: Record<string, string> = {
  'view-1': '/home',
  'view-2': '/inbox',
  'view-3': '/activity',
  'view-4': '/briefing',
  'view-5': '/schedule',
  'view-6': '/chat',
}

export const Shell = ({ children }: ShellProps) => {
  const { pathname, search } = useLocation()
  const go = useNavigate()
  const { who, leave, guest } = useSession()
  const { all, current, choose } = useSpace()
  const { settings } = useTeamSettings()
  const { channels, spaces } = useWorkspace()
  const { files: studioFiles } = useStudioFiles()
  const { conversations: homeChats, activeId: activeHomeChatId } = useHomeChats()
  const { tabs, activeId: activeTabId } = useWorkspaceTabs()

  const sidebarW = sidebarWidthPxFor(settings.sidebarWidth)

  const [width, onLayout] = useWidth()
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('hanzo.team.sidebar.collapsed') : null
      if (saved === 'true') return true
      return false
    } catch {
      return false
    }
  })
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [drawer, setDrawer] = useState(false)

  useEffect(() => setDrawer(false), [pathname, search])

  useEffect(() => {
    registerGlobalModApi()
    void hydrateWorkspaceMods()
  }, [])

  // Keep active browser tab synced with live route & item title
  useEffect(() => {
    let title: string | undefined
    let icon: TabIconKind | undefined
    if (pathname === '/' || pathname === '/home') {
      const activeChat = activeHomeChatId ? homeChats.find((c) => c.id === activeHomeChatId) : null
      if (activeChat) {
        title = activeChat.title
        icon = 'ai'
      }
    } else if (pathname.startsWith('/chat/')) {
      const id = pathname.slice('/chat/'.length).split('/')[0]
      const ch = channels.find((c) => c.id === id)
      if (ch) {
        title = ch.kind === 'dm' ? ch.name : `# ${ch.name}`
        icon = 'chat'
      }
    } else if (pathname.startsWith('/spaces/')) {
      const id = pathname.slice('/spaces/'.length).split('/')[0]
      const doc = spaces.find((s) => s.id === id)
      if (doc) {
        title = doc.title
        icon = 'docs'
      }
    } else if (pathname.startsWith('/studio/')) {
      const parts = pathname.split('/')
      const id = parts[3]
      const file = studioFiles.find((f) => f.id === id)
      if (file) {
        title = file.title
        icon = 'studio'
      }
    }
    syncTabWithLocation(pathname, title, icon)
  }, [pathname, channels, spaces, studioFiles, homeChats, activeHomeChatId])

  // Support `?settings=appearance` deep links on load
  useEffect(() => {
    if (!search) return
    const params = new URLSearchParams(search)
    const requested = params.get('settings')
    if (requested) {
      openSettingsModal(requested as SettingsTab)
    }
  }, [search])

  const wide = width >= INLINE_ASIDE
  const roomy = width >= INLINE_NAV
  const inlineNavOpen = Boolean(roomy && !navCollapsed)

  const toggleSidebar = useCallback(() => {
    if (!roomy) {
      setDrawer((v) => !v)
      return
    }
    setNavCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('hanzo.team.sidebar.collapsed', String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }, [roomy])

  const reach = useCallback(
    (path: string) => {
      go(path)
    },
    [go],
  )

  useEffect(() => {
    let chordC = 0
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable))
      // Global `c` then `t` chord -> quick create task (keyboard-first workflow)
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === 'c') {
          chordC = Date.now()
          return
        }
        if (e.key === 't' && Date.now() - chordC < 800) {
          chordC = 0
          e.preventDefault()
          reach('/issues')
          return
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '\\' && !e.altKey) {
        e.preventDefault()
        toggleSplitAgentPane()
        return
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        const created = openNewTab('/home', 'Home', 'home')
        reach(created.path)
        return
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w' && tabs.length > 1) {
        e.preventDefault()
        const next = closeTab(activeTabId)
        if (next) reach(next.path)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '[') {
        e.preventDefault()
        window.history.back()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ']') {
        e.preventDefault()
        window.history.forward()
        return
      }
      const action = matchTeamShortcut({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        repeat: e.repeat,
        defaultPrevented: e.defaultPrevented,
        isComposing: e.isComposing,
        isContentEditable: Boolean((e.target as HTMLElement | null)?.isContentEditable),
      })
      if (!action) return
      if (action === 'toggle-sidebar') {
        e.preventDefault()
        toggleSidebar()
      } else if (action === 'toggle-thread-pane') {
        e.preventDefault()
        toggleRightThreadPane()
      } else if (action === 'shortcuts') {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
      } else if (action === 'settings') {
        e.preventDefault()
        openSettingsModal('general')
      } else if (action === 'new-thread') {
        e.preventDefault()
        reach('/chat')
      } else if (action in VIEW_SHORTCUT_PATHS) {
        e.preventDefault()
        reach(VIEW_SHORTCUT_PATHS[action]!)
      }
    }
    const onCustomToggle = () => toggleSidebar()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('hanzo:team-toggle-sidebar', onCustomToggle)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('hanzo:team-toggle-sidebar', onCustomToggle)
    }
  }, [reach, toggleSidebar, tabs.length, activeTabId])

  const activeOrg = current ?? all[0]
  const resolvedName =
    who && !guest && (who.label || who.name || who.email)
      ? (who.label || who.name || who.email)!
      : who?.label || 'Workspace Member'

  const userIdentity = {
    sub: who?.id || '',
    name: resolvedName,
    email: who?.email || '',
    avatar: who?.avatar,
    owner: activeOrg?.org ?? '',
  }

  const currentOrgInfo = {
    name: activeOrg?.url ?? '',
    displayName: activeOrg?.name ?? 'Workspace',
  }
  const orgList = all.map((s) => ({ name: s.url, displayName: s.name }))

  return (
    <Screen style={{ backgroundColor: paint.ground }}>
      <BusinessHeader
        currentOrg={currentOrgInfo}
        onNavigate={reach}
        navSpan={sidebarW}
        navOpen={inlineNavOpen}
        onToggleNav={toggleSidebar}
        surfaceTitle={surfaceAt(pathname)?.label}
      />

      <XStack
        flex={1}
        minH={0}
        onLayout={onLayout}
        pr={SEAM}
        pb={SEAM}
        pt={2}
        gap={SEAM}
      >
        {/* Col 1: 48px Icon-Only Surface Rail */}
        <Rail
          onSurface={reach}
          onShortcuts={() => setShortcutsOpen((v) => !v)}
          account={{
            user: userIdentity,
            currentOrg: currentOrgInfo,
            orgs: orgList,
            onSelectOrg: (url: string) => {
              if (all.some((s) => s.url === url)) choose(url)
            },
            onConnectOrg: () => openConnectModal('connect'),
            onSettings: () => openSettingsModal('general'),
            onSignOut: () => leave(),
          }}
        />

        {/* Col 2: Floating Rounded Contextual Navigator Pane (256px) */}
        {inlineNavOpen ? (
          <YStack
            width={sidebarW}
            shrink={0}
            minH={0}
            rounded={PANE_ROUND}
            borderWidth={1}
            overflow="hidden"
            style={{
              backgroundColor: paint.sidebar,
              borderColor: paint.paneEdge,
              transition: 'width var(--team-panel-anim-ms, 150ms) ease',
            }}
            data-parity-key="shell.nav"
          >
            <UnifiedSidebar
              userName={userIdentity.name}
              userEmail={userIdentity.email}
              userAvatar={userIdentity.avatar}
              onSignOut={leave}
              onCollapse={toggleSidebar}
            />
          </YStack>
        ) : null}

        {/* Col 3: Floating Rounded Fluid Main Stage */}
        <YStack
          flex={1}
          minW={0}
          minH={0}
          rounded={PANE_ROUND}
          borderWidth={1}
          overflow="hidden"
          style={{ backgroundColor: paint.panel, borderColor: paint.paneEdge }}
          data-parity-key="shell.main"
          data-testid="team-main-stage"
          position="relative"
        >
          {!inlineNavOpen ? (
            <XStack
              {...press(toggleSidebar, 'Toggle left sidebar (⌘B)')}
              position="absolute"
              t={8}
              l={10}
              width={30}
              height={30}
              rounded={8}
              items="center"
              justify="center"
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              style={{ zIndex: 30 }}
              data-slot="sidebar-toggle"
              data-testid="sidebar-expand-btn"
            >
              <PanelLeft size={16} strokeWidth={1.85} color={paint.mute} />
            </XStack>
          ) : null}
          {children}
          {wide ? null : <RightPane full />}
        </YStack>

        {/* Col 4: On-Demand Floating Split Pane (Thread RHS / Agent Split / Workforce Roster) */}
        {wide ? <RightPane /> : null}
      </XStack>

      <Sheet open={drawer && !roomy} onOpenChange={setDrawer}>
        <SheetContent side="left" width={sidebarW} p={0} style={{ backgroundColor: paint.sidebar }}>
          <UnifiedSidebar
            userName={userIdentity.name}
            userEmail={userIdentity.email}
            userAvatar={userIdentity.avatar}
            onSignOut={leave}
          />
        </SheetContent>
      </Sheet>

      <Sheet open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <SheetContent side="right" width={360} p={PAD} style={{ backgroundColor: paint.sidebar }}>
          <YStack gap={12}>
            <SizableText fontSize={rung.row} fontWeight="600" style={{ color: paint.ink }}>
              Keyboard shortcuts
            </SizableText>
            <Separator borderColor={paint.rule} />
            {TEAM_SHORTCUTS.map((s) => (
              <XStack key={s.action} items="center" justify="space-between" py={4}>
                <SizableText fontSize={rung.body} style={{ color: paint.mute }}>
                  {s.label}
                </SizableText>
                <XStack
                  px={8}
                  py={2}
                  rounded={round.field}
                  borderWidth={1}
                  style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                >
                  <SizableText fontSize={rung.chip} fontWeight="600" style={{ color: paint.ink, fontFamily: 'var(--font-mono)' }}>
                    {isMacDesktop() ? s.mac : s.pc}
                  </SizableText>
                </XStack>
              </XStack>
            ))}
          </YStack>
        </SheetContent>
      </Sheet>

      <CreateModal />
      <ConnectOrgModal />
      <SettingsModal user={userIdentity} orgName={currentOrgInfo.displayName} />
    </Screen>
  )
}
