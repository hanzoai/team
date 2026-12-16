/**
 * Hanzo Team Public Editorial Landing Page (`/` signed-out & `/landing` preview)
 *
 * Short, simple, high-converting `hanzo.ai`-aligned obsidian page:
 * - Sticky 60px monochrome masthead (`hanzo` wordmark left; focused Team nav + outline `Sign in` right)
 * - Full-height dynamic topology hero (`<HeroTopology />`, ported 1:1 from `hanzo-inc/site`) beside shared `SignInPanel`
 * - Full-width interactive 9-tab workspace stage (`Home · Mail · Chat · Tasks · Calendar · Docs · CRM · Calls · Agents`)
 * - Crisp 3×2 monochrome capability grid (`#features`) + honest 2-card pricing strip (`#pricing`) + sleek footer
 */
import { Theme } from '@hanzo/gui'
import { SizableText, XStack, YStack } from '@hanzo/ui'
import { SignInPanel } from '@hanzo/ui/auth/panel'
import { ArrowRight, Check, GitBranch } from '@hanzogui/lucide-icons-2'
import { useState } from 'react'

import { brand } from '~/data/brand.ts'
import { useSession } from '~/data/session.tsx'
import { useHanzoPreferences } from '~/settings/preferences.ts'
import { press } from '~/shell/press.ts'
import { useWidth } from '~/shell/useWidth.ts'
import { paint, round } from '~/theme/theme.ts'
import { setAppearanceMode } from '~/workspace/store.ts'
import { GetTheApp } from './GetTheApp.tsx'
import { HeroTopology } from './HeroTopology.tsx'
import { CAPABILITY_CARDS, HANZO_SKILL_URL, SHOWCASE_TABS } from './landingData.ts'
import { shotSrc } from './shots.ts'
import { START } from './start.ts'
import { TeamLandingFooter } from './TeamLandingFooter.tsx'
import { TeamLandingMasthead } from './TeamLandingMasthead.tsx'

const SITE = 'https://hanzo.ai'
const SOURCE = 'https://factory.hanzo.ai/hanzoai/team'

const OSS_FEATURES = [
  'Full suite: Chat, Tasks, Docs, Mail, CRM, Calls & Agents',
  'Self-host via Docker, Kubernetes, or local hanzod',
  'Apache-2.0 / MIT · bring Zen or any OpenAI-compatible model',
] as const

const CLOUD_FEATURES = [
  'Unified Hanzo billing & shared AI compute across Hanzo',
  'SOC 2 · Hanzo IAM SSO · KMS secret isolation',
  'Included with paid Hanzo plans from $15/mo · zero ops',
] as const

export function TeamLanding() {
  const { standing, guest, depart, enterGuest, request } = useSession()
  const { effectiveTheme } = useHanzoPreferences()
  const [viewportWidth, onLayout] = useWidth()
  const isLight = effectiveTheme === 'light'
  const showInlineNav = viewportWidth >= 768
  const signedOut = standing !== 'in' || guest
  const split = signedOut && viewportWidth >= 960
  const [activeTabId, setActiveTabId] = useState<string>('home')

  const activeTabIdx = Math.max(
    0,
    SHOWCASE_TABS.findIndex((t) => t.id === activeTabId),
  )
  const activeTab = SHOWCASE_TABS[activeTabIdx] ?? SHOWCASE_TABS[0]

  const nextShowcaseTab = () => {
    const next = SHOWCASE_TABS[(activeTabIdx + 1) % SHOWCASE_TABS.length]
    setActiveTabId(next.id)
  }

  const jumpToWorkspaceTab = (tabId: string) => {
    setActiveTabId(tabId)
    document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openWorkspace = () => {
    if (standing === 'in' && !guest) {
      window.location.assign('/home')
      return
    }
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    if (isLocal) {
      enterGuest()
      window.location.assign('/home')
      return
    }
    void depart('signup')
  }

  const toggleTheme = () => {
    setAppearanceMode(isLight ? 'zen' : 'light')
  }

  const actionRow = (
    <XStack items="center" justify={split ? 'flex-start' : 'center'} gap={10} flexWrap="wrap">
      {!signedOut ? (
        <XStack
          {...press(openWorkspace, 'Open Workspace')}
          height={42}
          px={22}
          gap={7}
          rounded={round.pill}
          items="center"
          justify="center"
          style={{
            backgroundColor: paint.composerAccent,
            boxShadow: 'var(--team-landing-cta-glow)',
          }}
          data-testid="landing-get-hanzo-cta"
        >
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.composerAccentInk }}>
            Open Workspace
          </SizableText>
          <ArrowRight size={14} color={paint.composerAccentInk} />
        </XStack>
      ) : null}

      <a
        href={`${SITE}/contact?product=team`}
        target="_blank"
        rel="noreferrer"
        style={{ textDecoration: 'none' }}
      >
        <XStack
          height={40}
          px={18}
          rounded={round.pill}
          borderWidth={1}
          items="center"
          justify="center"
          style={{ backgroundColor: paint.card, borderColor: paint.border }}
          hoverStyle={{ background: paint.hover }}
        >
          <SizableText fontSize={13.5} fontWeight="500" style={{ color: paint.ink }}>
            Book a demo
          </SizableText>
        </XStack>
      </a>

      <a href={SOURCE} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
        <XStack
          height={40}
          px={16}
          gap={7}
          rounded={round.pill}
          borderWidth={1}
          items="center"
          justify="center"
          style={{ backgroundColor: 'transparent', borderColor: paint.border }}
          hoverStyle={{ background: paint.hover }}
        >
          <GitBranch size={14} color={paint.mute} />
          <SizableText fontSize={13.5} fontWeight="500" style={{ color: paint.mute }}>
            View source
          </SizableText>
        </XStack>
      </a>
    </XStack>
  )

  return (
    <Theme name={effectiveTheme}>
      <YStack
        className={isLight ? 'light t_light' : 'dark t_dark'}
        data-theme={effectiveTheme}
        data-testid="team-landing-page"
        onLayout={onLayout}
        height="100dvh"
        width="100%"
        style={{
          backgroundColor: isLight ? paint.ground : 'var(--team-landing-bg)',
          color: paint.ink,
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        <TeamLandingMasthead isLight={isLight} showInlineNav={showInlineNav} onToggleTheme={toggleTheme} />

        {/* FULL-HEIGHT DYNAMIC TOPOLOGY HERO */}
        <section
          id="top"
          data-testid="landing-hero-section"
          style={{
            position: 'relative',
            isolation: 'isolate',
            overflow: 'hidden',
            width: '100%',
            minHeight: 'calc(100dvh - 60px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: `1px solid ${paint.rule}`,
            boxSizing: 'border-box',
            flexShrink: 0,
          }}
        >
          <HeroTopology />

          <XStack
            width="100%"
            maxW={1160}
            items="center"
            justify={split ? 'space-between' : 'center'}
            gap={split ? 48 : 32}
            flexWrap={split ? 'nowrap' : 'wrap'}
            style={{
              position: 'relative',
              zIndex: 1,
              paddingInline: 'clamp(20px, 3vw, 40px)',
              paddingBlock: split ? 48 : 36,
              boxSizing: 'border-box',
            }}
            data-testid="landing-hero"
          >
            <YStack
              items={split ? 'flex-start' : 'center'}
              gap={18}
              flex={split ? 1 : undefined}
              minW={0}
              maxW={split ? 620 : 680}
              width={split ? undefined : '100%'}
            >
              <XStack
                px={12}
                py={5}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{
                  backgroundColor: 'var(--team-landing-badge-bg)',
                  borderColor: paint.border,
                  backdropFilter: 'blur(8px)',
                }}
              >
                <SizableText
                  fontSize={11}
                  fontWeight="600"
                  style={{
                    color: paint.mute,
                    fontFamily: 'var(--font-mono)',
                    letterSpacing: '0.08em',
                  }}
                >
                  HANZO TEAM · MULTIPLAYER AI WORKSPACE
                </SizableText>
              </XStack>

              <YStack gap={10} items={split ? 'flex-start' : 'center'} width="100%">
                <SizableText
                  render="h1"
                  m={0}
                  fontSize={split ? 56 : viewportWidth < 480 ? 34 : 46}
                  lineHeight={split ? 60 : viewportWidth < 480 ? 39 : 50}
                  fontWeight="600"
                  style={{
                    color: paint.ink,
                    fontFamily: 'var(--team-display-font)',
                    letterSpacing: '-0.035em',
                    textAlign: split ? 'left' : 'center',
                  }}
                  data-testid="landing-hero-title"
                >
                  The ultimate software suite.
                </SizableText>

                <SizableText
                  fontSize={split ? 24 : viewportWidth < 480 ? 18 : 21}
                  lineHeight={split ? 32 : 28}
                  fontWeight="500"
                  style={{
                    color: paint.mute,
                    fontFamily: 'var(--team-display-font)',
                    letterSpacing: '-0.02em',
                    textAlign: split ? 'left' : 'center',
                  }}
                >
                  Humans and AI teammates in one workspace.
                </SizableText>
              </YStack>

              <SizableText
                fontSize={16}
                lineHeight={25}
                style={{
                  color: paint.dim,
                  textAlign: split ? 'left' : 'center',
                  maxWidth: 540,
                }}
              >
                Replace Slack, Linear, Notion, Gmail, HubSpot, and Zoom with one fast, open-source workspace where agents work beside your team.
              </SizableText>

              {split || !signedOut ? (
                <YStack
                  gap={18}
                  pt={6}
                  width="100%"
                  items={split ? 'flex-start' : 'center'}
                  data-testid="landing-hero-actions"
                >
                  {actionRow}
                  <GetTheApp center={!split} />
                </YStack>
              ) : null}
            </YStack>

            {signedOut ? (
              <YStack width="100%" maxW={split ? 400 : 420} shrink={0} data-testid="landing-signin-panel">
                <SignInPanel
                  title={`Sign in to Hanzo ${brand.title}`}
                  line="Channels, issues, docs, mail, and AI teammates in one workspace."
                  signin={SITE}
                  request={request}
                  termsHref={`${SITE}/terms`}
                  privacyHref={`${SITE}/privacy`}
                  background={paint.card}
                  borderColor={paint.border}
                  signup
                />
              </YStack>
            ) : null}

            {signedOut && !split ? (
              <YStack width="100%" items="center" gap={18} pt={4} data-testid="landing-hero-actions">
                {actionRow}
                <GetTheApp center />
              </YStack>
            ) : null}
          </XStack>
        </section>

        {/* FULL-WIDTH INTERACTIVE WORKSPACE STAGE */}
        <YStack
          id="workspace"
          width="100%"
          shrink={0}
          items="center"
          style={{
            paddingInline: 'clamp(16px, 3vw, 36px)',
            paddingBlock: 'clamp(52px, 6vw, 84px)',
            boxSizing: 'border-box',
          }}
        >
          <YStack width="100%" maxW={1200} gap={24} items="center">
            <YStack gap={8} items="center" maxW={680}>
              <SizableText
                fontSize={11}
                fontWeight="600"
                style={{ color: paint.dim, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
              >
                WORKSPACE
              </SizableText>
              <SizableText
                render="h2"
                m={0}
                fontSize={viewportWidth < 640 ? 28 : 36}
                lineHeight={viewportWidth < 640 ? 34 : 42}
                fontWeight="600"
                style={{
                  color: paint.ink,
                  fontFamily: 'var(--team-display-font)',
                  letterSpacing: '-0.03em',
                  textAlign: 'center',
                }}
              >
                Every surface, one obsidian command center.
              </SizableText>
            </YStack>

            <YStack
              id="landing-showcase"
              width="100%"
              rounded={20}
              pt={18}
              px={viewportWidth < 640 ? 12 : 20}
              pb={viewportWidth < 640 ? 14 : 20}
              gap={16}
              overflow="hidden"
              items="center"
              borderWidth={1}
              style={{
                borderColor: paint.border,
                background: 'var(--team-landing-hero-gradient)',
                boxShadow: 'var(--team-landing-window-shadow)',
              }}
              data-testid="landing-showcase-card"
            >
              {/* Pill Tab Switcher */}
              <XStack items="center" justify="center" gap={8} maxW="100%">
                <XStack
                  p={4}
                  gap={2}
                  rounded={round.pill}
                  borderWidth={1}
                  maxW="100%"
                  style={{
                    backgroundColor: 'var(--team-landing-tab-bg)',
                    borderColor: 'var(--team-landing-tab-border)',
                    backdropFilter: 'blur(12px)',
                    overflowX: 'auto',
                    scrollbarWidth: 'none',
                  }}
                >
                  {SHOWCASE_TABS.map((tab) => {
                    const active = tab.id === activeTab.id
                    return (
                      <XStack
                        key={tab.id}
                        {...press(() => setActiveTabId(tab.id), tab.label)}
                        height={32}
                        px={14}
                        rounded={round.pill}
                        items="center"
                        style={{ backgroundColor: active ? paint.composerAccent : 'transparent' }}
                        data-testid={`landing-tab-${tab.id}`}
                      >
                        <SizableText
                          fontSize={13}
                          fontWeight={active ? '600' : '500'}
                          style={{ color: active ? paint.composerAccentInk : paint.ink, whiteSpace: 'nowrap' }}
                        >
                          {tab.label}
                        </SizableText>
                      </XStack>
                    )
                  })}
                </XStack>

                <XStack
                  {...press(nextShowcaseTab, 'Next showcase view')}
                  width={38}
                  height={38}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  justify="center"
                  shrink={0}
                  style={{
                    backgroundColor: 'var(--team-landing-tab-bg)',
                    borderColor: 'var(--team-landing-tab-border)',
                    backdropFilter: 'blur(12px)',
                  }}
                  hoverStyle={{ background: paint.hover }}
                  data-testid="landing-tab-next"
                >
                  <ArrowRight size={15} color={paint.ink} />
                </XStack>
              </XStack>

              {/* Framed 16:9 Product Capture (objectFit: contain — zero cropping) */}
              <YStack
                width="100%"
                rounded={12}
                borderWidth={1}
                overflow="hidden"
                style={{ borderColor: paint.border, backgroundColor: paint.ground }}
              >
                <XStack
                  data-slot="landing-picture-bar"
                  height={32}
                  px={14}
                  items="center"
                  justify="space-between"
                  borderBottomWidth={1}
                  style={{ backgroundColor: paint.card, borderBottomColor: paint.rule }}
                >
                  <XStack gap={6} items="center">
                    <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.border }} />
                    <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.border }} />
                    <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.border }} />
                  </XStack>
                  <SizableText fontSize={11} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                    {`hanzo.team / ${activeTab.id}`}
                  </SizableText>
                  <XStack
                    px={8}
                    py={2}
                    rounded={round.pill}
                    borderWidth={1}
                    style={{ borderColor: paint.border, backgroundColor: paint.ground }}
                  >
                    <SizableText fontSize={10.5} fontWeight="500" style={{ color: paint.dim }}>
                      Demo
                    </SizableText>
                  </XStack>
                </XStack>

                <div
                  data-slot="landing-picture-frame"
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '16 / 9',
                    backgroundColor: paint.ground,
                  }}
                >
                  <img
                    src={shotSrc(activeTab.shot, isLight ? 'light' : 'dark')}
                    alt={activeTab.shot.alt}
                    decoding="async"
                    style={{
                      display: 'block',
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      objectPosition: 'center center',
                    }}
                    data-testid="landing-showcase-img"
                  />
                </div>
              </YStack>

              {/* Subtle Caption + Next Trigger */}
              <XStack width="100%" px={4} items="center" justify="space-between" flexWrap="wrap" gap={12}>
                <YStack gap={2} flex={1} minW={240}>
                  <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                    {activeTab.headline}
                  </SizableText>
                  <SizableText fontSize={13} lineHeight={20} style={{ color: paint.mute }}>
                    {activeTab.summary}
                  </SizableText>
                </YStack>
                <XStack
                  {...press(nextShowcaseTab, 'Next surface')}
                  height={32}
                  px={14}
                  gap={6}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  shrink={0}
                  style={{ backgroundColor: 'transparent', borderColor: paint.border }}
                  hoverStyle={{ background: paint.hover }}
                >
                  <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.ink }}>
                    Next
                  </SizableText>
                  <ArrowRight size={13} color={paint.ink} />
                </XStack>
              </XStack>
            </YStack>
          </YStack>
        </YStack>

        {/* TIGHT 3x2 MONOCHROME CAPABILITY GRID */}
        <YStack
          id="features"
          width="100%"
          shrink={0}
          items="center"
          borderTopWidth={1}
          style={{
            borderTopColor: paint.rule,
            paddingInline: 'clamp(16px, 3vw, 36px)',
            paddingBlock: 'clamp(52px, 6vw, 80px)',
            boxSizing: 'border-box',
          }}
        >
          <YStack width="100%" maxW={1200} gap={28}>
            <YStack gap={8} maxW={640}>
              <SizableText
                fontSize={11}
                fontWeight="600"
                style={{ color: paint.dim, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
              >
                FEATURES
              </SizableText>
              <SizableText
                render="h2"
                m={0}
                fontSize={viewportWidth < 640 ? 28 : 34}
                lineHeight={viewportWidth < 640 ? 34 : 40}
                fontWeight="600"
                style={{
                  color: paint.ink,
                  fontFamily: 'var(--team-display-font)',
                  letterSpacing: '-0.03em',
                }}
              >
                Six core surfaces. Zero tab sprawl.
              </SizableText>
            </YStack>

            <div className="hz-team-features-grid" data-testid="landing-features-grid">
              {CAPABILITY_CARDS.map((card) => {
                const Icon = card.icon
                return (
                  <YStack
                    key={card.id}
                    {...press(() => jumpToWorkspaceTab(card.tabId), `Preview ${card.title}`)}
                    p={22}
                    gap={12}
                    rounded={14}
                    borderWidth={1}
                    style={{
                      backgroundColor: paint.card,
                      borderColor: paint.border,
                      boxSizing: 'border-box',
                    }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <XStack items="center" justify="space-between">
                      <YStack
                        width={36}
                        height={36}
                        rounded={10}
                        borderWidth={1}
                        items="center"
                        justify="center"
                        style={{ backgroundColor: paint.ground, borderColor: paint.border }}
                      >
                        <Icon size={17} color={paint.ink} />
                      </YStack>
                      <ArrowRight size={14} color={paint.dim} />
                    </XStack>
                    <YStack gap={6}>
                      <SizableText fontSize={16} fontWeight="600" style={{ color: paint.ink, letterSpacing: '-0.015em' }}>
                        {card.title}
                      </SizableText>
                      <SizableText fontSize={13.5} lineHeight={21} style={{ color: paint.mute }}>
                        {card.summary}
                      </SizableText>
                    </YStack>
                  </YStack>
                )
              })}
            </div>
          </YStack>
        </YStack>

        {/* CLEAN, HONEST 2-CARD PRICING STRIP */}
        <YStack
          id="pricing"
          width="100%"
          shrink={0}
          items="center"
          borderTopWidth={1}
          style={{
            borderTopColor: paint.rule,
            paddingInline: 'clamp(16px, 3vw, 36px)',
            paddingBlock: 'clamp(52px, 6vw, 80px)',
            boxSizing: 'border-box',
          }}
        >
          <YStack width="100%" maxW={1200} gap={28}>
            <YStack gap={8} maxW={640}>
              <SizableText
                fontSize={11}
                fontWeight="600"
                style={{ color: paint.dim, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
              >
                PRICING
              </SizableText>
              <SizableText
                render="h2"
                m={0}
                fontSize={viewportWidth < 640 ? 28 : 34}
                lineHeight={viewportWidth < 640 ? 34 : 40}
                fontWeight="600"
                style={{
                  color: paint.ink,
                  fontFamily: 'var(--team-display-font)',
                  letterSpacing: '-0.03em',
                }}
              >
                Open source forever. Managed when you scale.
              </SizableText>
            </YStack>

            <div className="hz-team-pricing-grid" data-testid="landing-pricing-grid">
              {/* Card 1: Open Source / Self-Hosted */}
              <YStack
                p={28}
                gap={20}
                rounded={16}
                borderWidth={1}
                justify="space-between"
                style={{ backgroundColor: paint.card, borderColor: paint.border, boxSizing: 'border-box' }}
              >
                <YStack gap={16}>
                  <YStack gap={6}>
                    <SizableText
                      fontSize={12}
                      fontWeight="600"
                      style={{ color: paint.dim, fontFamily: 'var(--font-mono)', letterSpacing: '0.06em' }}
                    >
                      OPEN SOURCE · SELF-HOSTED
                    </SizableText>
                    <XStack items="baseline" gap={8}>
                      <SizableText fontSize={36} fontWeight="700" style={{ color: paint.ink, letterSpacing: '-0.03em' }}>
                        $0
                      </SizableText>
                      <SizableText fontSize={14} style={{ color: paint.mute }}>
                        forever · unlimited seats
                      </SizableText>
                    </XStack>
                  </YStack>

                  <YStack gap={10}>
                    {OSS_FEATURES.map((line) => (
                      <XStack key={line} items="center" gap={10}>
                        <Check size={14} color={paint.mute} />
                        <SizableText fontSize={13.5} lineHeight={20} style={{ color: paint.mute }}>
                          {line}
                        </SizableText>
                      </XStack>
                    ))}
                  </YStack>
                </YStack>

                <a href={SOURCE} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                  <XStack
                    height={40}
                    px={18}
                    gap={8}
                    rounded={round.pill}
                    borderWidth={1}
                    items="center"
                    justify="center"
                    style={{ backgroundColor: 'transparent', borderColor: 'var(--team-landing-outline-border)' }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <GitBranch size={14} color={paint.ink} />
                    <SizableText fontSize={13.5} fontWeight="500" style={{ color: paint.ink }}>
                      Deploy from Factory
                    </SizableText>
                  </XStack>
                </a>
              </YStack>

              {/* Card 2: Hanzo Cloud Team */}
              <YStack
                p={28}
                gap={20}
                rounded={16}
                borderWidth={1}
                justify="space-between"
                style={{ backgroundColor: paint.card, borderColor: 'var(--team-landing-outline-border)', boxSizing: 'border-box' }}
              >
                <YStack gap={16}>
                  <YStack gap={6}>
                    <SizableText
                      fontSize={12}
                      fontWeight="600"
                      style={{ color: paint.ink, fontFamily: 'var(--font-mono)', letterSpacing: '0.06em' }}
                    >
                      HANZO CLOUD TEAM
                    </SizableText>
                    <XStack items="baseline" gap={8}>
                      <SizableText fontSize={36} fontWeight="700" style={{ color: paint.ink, letterSpacing: '-0.03em' }}>
                        $20
                      </SizableText>
                      <SizableText fontSize={14} style={{ color: paint.mute }}>
                        / seat / mo · unified Hanzo billing
                      </SizableText>
                    </XStack>
                  </YStack>

                  <YStack gap={10}>
                    {CLOUD_FEATURES.map((line) => (
                      <XStack key={line} items="center" gap={10}>
                        <Check size={14} color={paint.ink} />
                        <SizableText fontSize={13.5} lineHeight={20} style={{ color: paint.ink }}>
                          {line}
                        </SizableText>
                      </XStack>
                    ))}
                  </YStack>
                </YStack>

                <XStack items="center" gap={12} flexWrap="wrap">
                  <a href="/login" style={{ textDecoration: 'none', flex: 1, minWidth: 150 }}>
                    <XStack
                      height={40}
                      px={20}
                      gap={7}
                      rounded={round.pill}
                      items="center"
                      justify="center"
                      style={{
                        backgroundColor: paint.composerAccent,
                        boxShadow: 'var(--team-landing-cta-glow)',
                      }}
                    >
                      <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                        Sign in
                      </SizableText>
                      <ArrowRight size={14} color={paint.composerAccentInk} />
                    </XStack>
                  </a>
                  <a href={START} style={{ textDecoration: 'none' }}>
                    <XStack
                      height={40}
                      px={16}
                      rounded={round.pill}
                      borderWidth={1}
                      items="center"
                      justify="center"
                      style={{ backgroundColor: 'transparent', borderColor: paint.border }}
                      hoverStyle={{ background: paint.hover }}
                    >
                      <SizableText fontSize={13} fontWeight="500" style={{ color: paint.mute }}>
                        Create a team →
                      </SizableText>
                    </XStack>
                  </a>
                </XStack>
              </YStack>
            </div>
          </YStack>
        </YStack>

        <TeamLandingFooter isLight={isLight} skillUrl={HANZO_SKILL_URL} />
      </YStack>
    </Theme>
  )
}
