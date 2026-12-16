/**
 * Hanzo Team Public Editorial Landing Page (`/` signed-out & `/landing` preview)
 *
 * Platform-aligned monochrome obsidian editorial layout:
 * - Sticky console masthead with Hanzo mark, navigation, and Sign in
 * - Left sticky feature directory rail (`Search ⌘F`, theme toggle, Home, Wall of love,
 *   Top features, Main benefits, More features)
 * - Dot-grid hero with display headline beside the shared `SignInPanel`
 *   (`@hanzo/ui/auth/panel`), `GetTheApp` chips, and Factory source links
 * - Interactive monochrome showcase cycling through theme-aware real Hanzo Team
 *   workspace captures (`objectFit: 'contain'` inside 16:9 frame — zero cropping),
 *   authentic Hanzo trust bar, live feature callout, `SkillQuickstartCard`, and footer
 */
import { Theme } from '@hanzo/gui'
import { Input, SizableText, XStack, YStack } from '@hanzo/ui'
import { SignInPanel } from '@hanzo/ui/auth/panel'
import {
  ArrowRight,
  FileText,
  GitBranch,
  Globe,
  Heart,
  Home,
  Moon,
  Search,
  ShieldCheck,
  Sun,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo, useRef, useState } from 'react'

import { brand } from '~/data/brand.ts'
import { useSession } from '~/data/session.tsx'
import { useHanzoPreferences } from '~/settings/preferences.ts'
import { HanzoLogoMark } from '~/shell/HanzoLogoMark.tsx'
import { press } from '~/shell/press.ts'
import { useWidth } from '~/shell/useWidth.ts'
import { paint, round } from '~/theme/theme.ts'
import { setAppearanceMode } from '~/workspace/store.ts'
import { GetTheApp } from './GetTheApp.tsx'
import {
  ALL_NAV_ITEMS,
  HANZO_SKILL_URL,
  MAIN_BENEFITS,
  MORE_FEATURES,
  SHOWCASE_TABS,
  TOP_FEATURES,
  type Glyph,
  type NavFeature,
} from './landingData.ts'
import { shotSrc } from './shots.ts'
import { SkillQuickstartCard } from './SkillQuickstartCard.tsx'
import { START } from './start.ts'
import { TeamLandingFooter } from './TeamLandingFooter.tsx'

const SITE = 'https://hanzo.ai'
const DOCS = 'https://docs.hanzo.team'
const SOURCE = 'https://factory.hanzo.ai/hanzoai/team'

export function TeamLanding() {
  const { standing, guest, depart, enterGuest, request } = useSession()
  const { effectiveTheme } = useHanzoPreferences()
  const [viewportWidth, onLayout] = useWidth()
  const isLight = effectiveTheme === 'light'
  const showRails = viewportWidth >= 1080
  const showDividers = viewportWidth >= 640
  const signedOut = standing !== 'in' || guest
  // Text beside the sign-in card needs ~680px in the centre column. Signed out, the right rail's
  // actions move under the text, so only the left rail (224px) takes width.
  const centre = viewportWidth - (showRails ? (signedOut ? 224 : 448) : 0) - 48
  const split = signedOut && centre >= 680
  const rightRail = showRails && !split
  const [activeTabId, setActiveTabId] = useState<string>('home')
  const [activeFeatureId, setActiveFeatureId] = useState<string>('home-nav')
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const activeTabIdx = Math.max(
    0,
    SHOWCASE_TABS.findIndex((t) => t.id === activeTabId),
  )
  const activeTab = SHOWCASE_TABS[activeTabIdx] ?? SHOWCASE_TABS[0]
  const activeFeature = ALL_NAV_ITEMS.find((f) => f.id === activeFeatureId) ?? null

  const activeShot = activeFeature?.shot ?? activeTab.shot
  const activeCaptionTitle = activeFeature ? activeFeature.label : activeTab.label
  const activeCaptionBody = activeFeature ? activeFeature.summary : activeTab.summary

  const filterList = (items: readonly NavFeature[]) => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q),
    )
  }

  const filteredTop = useMemo(() => filterList(TOP_FEATURES), [query])
  const filteredBenefits = useMemo(() => filterList(MAIN_BENEFITS), [query])
  const filteredMore = useMemo(() => filterList(MORE_FEATURES), [query])

  const selectFeature = (item: NavFeature) => {
    setActiveFeatureId(item.id)
    if (item.showcaseId) setActiveTabId(item.showcaseId)
  }

  const nextShowcaseTab = () => {
    const next = SHOWCASE_TABS[(activeTabIdx + 1) % SHOWCASE_TABS.length]
    setActiveFeatureId('home-nav')
    setActiveTabId(next.id)
  }

  const startSignUp = () => {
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

  const signUpCta = (
    <XStack
      {...press(startSignUp, 'Sign Up')}
      height={40}
      px={18}
      gap={7}
      rounded={round.pill}
      items="center"
      justify="center"
      style={{
        backgroundColor: paint.composerAccent,
        boxShadow: 'var(--team-landing-cta-glow)',
      }}
      data-testid="landing-signup-cta"
    >
      <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>
        Sign Up
      </SizableText>
      <ArrowRight size={14} color={paint.composerAccentInk} />
    </XStack>
  )

  const demoCta = (
    <XStack items="center" gap={10} flexWrap="wrap">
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

  const downloadLinks = (
    <YStack gap={8} pl={4}>
      <SizableText fontSize={12} fontWeight="500" style={{ color: paint.dim }}>
        Downloads
      </SizableText>
      <YStack gap={8} pl={8}>
        {[
          ['Download for Desktop', `${SITE}/download`],
          ['Download for iOS', `${SITE}/download#ios`],
          ['Download for Android', `${SITE}/download#android`],
        ].map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
            <SizableText fontSize={13} style={{ color: paint.mute }}>
              {label}
            </SizableText>
          </a>
        ))}
      </YStack>
    </YStack>
  )

  const siteLinks = (
    <YStack gap={10} pl={4}>
      <SizableText fontSize={12} fontWeight="500" style={{ color: paint.dim }}>
        Links
      </SizableText>
      <XStack items="center" gap={12} pl={4}>
        <a href={SOURCE} target="_blank" rel="noreferrer" aria-label="Factory source" style={{ color: 'inherit' }}>
          <GitBranch size={16} color={paint.mute} />
        </a>
        <a href={DOCS} target="_blank" rel="noreferrer" aria-label="Docs" style={{ color: 'inherit' }}>
          <FileText size={16} color={paint.mute} />
        </a>
        <a href={SITE} target="_blank" rel="noreferrer" aria-label="Hanzo AI" style={{ color: 'inherit' }}>
          <Globe size={16} color={paint.mute} />
        </a>
      </XStack>
    </YStack>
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
        {/* CANONICAL HANZO CONSOLE TOP MASTHEAD */}
        <XStack
          render="header"
          height={60}
          px={20}
          items="center"
          justify="space-between"
          gap={16}
          borderBottomWidth={1}
          style={{
            borderBottomColor: paint.rule,
            backgroundColor: isLight ? paint.ground : 'var(--team-landing-bg)',
            position: 'sticky' as const,
            top: 0,
            zIndex: 50,
          }}
          data-slot="landing-masthead"
        >
          <XStack items="center" gap={10}>
            <a
              href={SITE}
              aria-label="Hanzo"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              <HanzoLogoMark size={20} />
              <SizableText
                fontSize={22}
                fontWeight="700"
                style={{ color: paint.ink, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                hanzo
              </SizableText>
            </a>
            <YStack width={1} height={16} style={{ backgroundColor: paint.rule }} />
            <SizableText fontSize={13} fontWeight="500" style={{ color: paint.mute }}>
              Team
            </SizableText>
          </XStack>

          {showDividers ? (
            <XStack render="nav" aria-label="Hanzo Team navigation" items="center" gap={22}>
              {[
                ['Features', '#landing-showcase'],
                ['Pricing', START],
                ['Docs', DOCS],
                ['Platform', 'https://platform.hanzo.ai'],
                ['App', 'https://hanzo.app'],
                ['Bot', 'https://hanzo.bot'],
              ].map(([label, href]) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel={href.startsWith('http') ? 'noreferrer' : undefined}
                  style={{ textDecoration: 'none' }}
                >
                  <SizableText fontSize={13} fontWeight="500" style={{ color: paint.mute }}>
                    {label}
                  </SizableText>
                </a>
              ))}
            </XStack>
          ) : null}

          <XStack items="center" gap={10}>
            <XStack
              {...press(toggleTheme, 'Toggle light or dark theme')}
              width={32}
              height={32}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              justify="center"
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              {isLight ? <Moon size={14} color={paint.mute} /> : <Sun size={14} color={paint.mute} />}
            </XStack>
            <a href="/login" style={{ textDecoration: 'none' }}>
              <XStack
                height={34}
                px={14}
                rounded={round.pill}
                items="center"
                style={{ backgroundColor: paint.composerAccent }}
              >
                <SizableText fontSize={13} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                  Sign in
                </SizableText>
              </XStack>
            </a>
          </XStack>
        </XStack>

        {/* 3-COLUMN EDITORIAL BODY */}
        <XStack width="100%" shrink={0} items="flex-start">
          {/* LEFT RAIL: Sticky Docs & Feature Directory */}
          {showRails ? (
            <YStack
              width={224}
              shrink={0}
              px={14}
              py={16}
              gap={18}
              borderRightWidth={1}
              style={{
                borderRightColor: paint.rule,
                position: 'sticky' as const,
                top: 60,
                height: 'calc(100dvh - 60px)',
                overflowY: 'auto',
              }}
              data-testid="landing-left-rail"
            >
              {/* Search ⌘F */}
              <XStack
                height={34}
                px={11}
                gap={7}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <Search size={13} color={paint.dim} />
                <Input
                  ref={searchRef}
                  flex={1}
                  unstyled
                  fontSize={12.5}
                  color={paint.ink}
                  placeholder="Search ⌘F"
                  value={query}
                  onChangeText={setQuery}
                />
              </XStack>

              {/* Primary Links */}
              <YStack gap={2}>
                <LandingNavRow
                  icon={Home}
                  label="Home"
                  active={activeFeatureId === 'home-nav'}
                  onPress={() => {
                    setActiveFeatureId('home-nav')
                    setActiveTabId('home')
                  }}
                />
                <LandingNavRow
                  icon={Heart}
                  label="Wall of love"
                  active={activeFeatureId === 'love'}
                  onPress={() => {
                    setActiveFeatureId('love')
                    document.getElementById('landing-proof')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                />
              </YStack>

              {/* Top Features */}
              {filteredTop.length > 0 ? (
                <YStack gap={2}>
                  <SizableText px={8} pb={4} fontSize={11.5} fontWeight="500" style={{ color: paint.dim }}>
                    Top features
                  </SizableText>
                  {filteredTop.map((item) => (
                    <LandingNavRow
                      key={item.id}
                      icon={item.icon}
                      label={item.label}
                      active={activeFeatureId === item.id}
                      onPress={() => selectFeature(item)}
                    />
                  ))}
                </YStack>
              ) : null}

              {/* Main Benefits */}
              {filteredBenefits.length > 0 ? (
                <YStack gap={2}>
                  <SizableText px={8} pb={4} fontSize={11.5} fontWeight="500" style={{ color: paint.dim }}>
                    Main benefits
                  </SizableText>
                  {filteredBenefits.map((item) => (
                    <LandingNavRow
                      key={item.id}
                      icon={item.icon}
                      label={item.label}
                      active={activeFeatureId === item.id}
                      onPress={() => selectFeature(item)}
                    />
                  ))}
                </YStack>
              ) : null}

              {/* More Features */}
              {filteredMore.length > 0 ? (
                <YStack gap={2}>
                  <SizableText px={8} pb={4} fontSize={11.5} fontWeight="500" style={{ color: paint.dim }}>
                    More features
                  </SizableText>
                  {filteredMore.map((item) => (
                    <LandingNavRow
                      key={item.id}
                      icon={item.icon}
                      label={item.label}
                      active={activeFeatureId === item.id}
                      onPress={() => selectFeature(item)}
                    />
                  ))}
                </YStack>
              ) : null}
            </YStack>
          ) : null}

          {/* CENTER COLUMN: Dot-Grid Hero + SignInPanel + Interactive Monochrome Showcase */}
          <YStack flex={1} minW={0} items="center" pb={64} gap={36}>
            {/* Dot-grid Hero Band matching platform.hanzo.ai */}
            <YStack
              width="100%"
              items="center"
              px={24}
              py={split ? 52 : 36}
              borderBottomWidth={1}
              style={{
                borderBottomColor: paint.rule,
                backgroundImage: 'var(--team-landing-hero-bg)',
                backgroundSize: '18px 18px',
              }}
            >
              <XStack
                width="100%"
                maxW={split ? 960 : 680}
                items="center"
                justify="center"
                gap={split ? 40 : 28}
                flexWrap={split ? 'nowrap' : 'wrap'}
                data-testid="landing-hero"
              >
                <YStack
                  items={split ? 'flex-start' : 'center'}
                  gap={16}
                  flex={split ? 1 : undefined}
                  minW={0}
                  width={split ? undefined : '100%'}
                >
                  <SizableText
                    render="h1"
                    m={0}
                    fontSize={split ? 46 : viewportWidth < 480 ? 34 : 44}
                    lineHeight={split ? 52 : viewportWidth < 480 ? 40 : 50}
                    fontWeight="600"
                    style={{
                      color: paint.ink,
                      fontFamily: 'var(--team-display-font)',
                      letterSpacing: '-0.03em',
                      textAlign: split ? 'left' : 'center',
                    }}
                    data-testid="landing-hero-title"
                  >
                    The ultimate software suite.
                  </SizableText>

                  <SizableText
                    fontSize={16.5}
                    lineHeight={25}
                    style={{
                      color: paint.mute,
                      textAlign: split ? 'left' : 'center',
                      maxWidth: 520,
                    }}
                  >
                    Hanzo Team replaces 27+ apps with a cohesive, fast, open source workspace for humans and AI teammates.
                  </SizableText>

                  {split ? (
                    <YStack gap={20} pt={8} width="100%" items="flex-start" data-testid="landing-hero-actions">
                      {demoCta}
                      <GetTheApp />
                    </YStack>
                  ) : null}

                  {signedOut ? null : (
                    <XStack items="center" justify="center" flexWrap="wrap" gap={12} pt={6}>
                      <XStack
                        {...press(startSignUp, 'Open Workspace')}
                        height={42}
                        px={26}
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
                      </XStack>
                      {demoCta}
                    </XStack>
                  )}
                </YStack>

                {signedOut ? (
                  <YStack width="100%" maxW={split ? 380 : 420} shrink={0} data-testid="landing-signin-panel">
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

                {/* Narrow: actions centered under the card */}
                {signedOut && !split ? (
                  <YStack width="100%" items="center" gap={18} pt={4} data-testid="landing-hero-actions">
                    {demoCta}
                    <GetTheApp center />
                  </YStack>
                ) : null}
              </XStack>
            </YStack>

            {/* Content below the hero band */}
            <YStack width="100%" items="center" px={24} gap={36}>
              {/* Monochrome Obsidian Showcase Card with Interactive Tab Strip */}
              <YStack
                id="landing-showcase"
                width="100%"
                maxW={860}
                rounded={20}
                pt={18}
                px={viewportWidth < 640 ? 12 : 20}
                pb={viewportWidth < 640 ? 12 : 20}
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
                {/* Floating Tab Pill Bar + Next Arrow */}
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
                      const active = tab.id === activeTab.id && !activeFeature?.shot
                      return (
                        <XStack
                          key={tab.id}
                          {...press(() => {
                            setActiveFeatureId('home-nav')
                            setActiveTabId(tab.id)
                          }, tab.label)}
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
                    data-testid="landing-tab-next"
                  >
                    <ArrowRight size={15} color={paint.ink} />
                  </XStack>
                </XStack>

                {/* Framed Application Screenshot Window (16:9 contain — never cropped) */}
                <YStack
                  width="100%"
                  rounded={12}
                  borderWidth={1}
                  overflow="hidden"
                  style={{
                    borderColor: paint.border,
                    backgroundColor: paint.ground,
                  }}
                >
                  {/* Minimal Window Header Strip with non-overlapping Demo pill */}
                  <XStack
                    data-slot="landing-picture-bar"
                    height={30}
                    px={12}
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
                      {`hanzo.team / ${activeCaptionTitle.toLowerCase()}`}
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
                      src={shotSrc(activeShot, isLight ? 'light' : 'dark')}
                      alt={activeShot.alt}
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
              </YStack>

              {/* Trust & Proof Bar (3 Columns) */}
              <XStack
                id="landing-proof"
                width="100%"
                maxW={860}
                pt={4}
                items="center"
                justify="space-around"
                flexWrap="wrap"
                gap={24}
              >
                <YStack items="center" gap={6} flex={1} minW={180}>
                  <SizableText fontSize={18} fontWeight="700" style={{ color: paint.ink, letterSpacing: -0.4 }}>
                    Hanzo AI
                  </SizableText>
                  <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                    Techstars &apos;17 · Enterprise AI Cloud
                  </SizableText>
                </YStack>

                {showDividers ? <YStack width={1} height={36} style={{ backgroundColor: paint.rule }} /> : null}

                <YStack items="center" gap={6} flex={1} minW={180}>
                  <XStack items="center" gap={8}>
                    <ShieldCheck size={20} color={paint.ink} />
                    <SizableText fontSize={15} fontWeight="600" style={{ color: paint.ink }}>
                      SOC 2 · IAM · KMS
                    </SizableText>
                  </XStack>
                  <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                    Zero-trust Hanzo Cloud &amp; local hanzod
                  </SizableText>
                </YStack>

                {showDividers ? <YStack width={1} height={36} style={{ backgroundColor: paint.rule }} /> : null}

                <YStack items="center" gap={6} flex={1} minW={180}>
                  <a href={SOURCE} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                    <XStack items="center" gap={7}>
                      <GitBranch size={18} color={paint.ink} />
                      <SizableText fontSize={16} fontWeight="700" style={{ color: paint.ink }}>
                        Apache-2.0 / MIT
                      </SizableText>
                    </XStack>
                  </a>
                  <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                    Open source · factory.hanzo.ai/hanzoai/team
                  </SizableText>
                </YStack>
              </XStack>

              {/* Live Selected Feature Callout */}
              <YStack
                width="100%"
                maxW={860}
                p={20}
                rounded={14}
                borderWidth={1}
                gap={8}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <XStack items="center" justify="space-between" flexWrap="wrap" gap={8}>
                  <SizableText fontSize={15} fontWeight="600" style={{ color: paint.ink }}>
                    {activeCaptionTitle}
                  </SizableText>
                  <a href={START} style={{ textDecoration: 'none' }}>
                    <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.mute }}>
                      Included from $15/mo · Team bundles from $20/seat →
                    </SizableText>
                  </a>
                </XStack>
                <SizableText fontSize={13.5} lineHeight={21} style={{ color: paint.mute }}>
                  {activeCaptionBody}
                </SizableText>
              </YStack>

              <SkillQuickstartCard />
            </YStack>
          </YStack>

          {/* RIGHT RAIL: Sticky Sign Up, Demo, Downloads & Links (when signed in) */}
          {rightRail ? (
            <YStack
              width={224}
              shrink={0}
              px={16}
              py={16}
              gap={24}
              style={{
                position: 'sticky' as const,
                top: 60,
                height: 'calc(100dvh - 60px)',
              }}
              data-testid="landing-right-rail"
            >
              <YStack gap={10}>
                {signUpCta}
                {demoCta}
              </YStack>

              {downloadLinks}

              {siteLinks}
            </YStack>
          ) : null}
        </XStack>

        {/* CANONICAL HANZO FOOTER */}
        <TeamLandingFooter isLight={isLight} skillUrl={HANZO_SKILL_URL} />
      </YStack>
    </Theme>
  )
}

function LandingNavRow({
  icon: Icon,
  label,
  active,
  onPress,
}: {
  icon: Glyph
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <XStack
      {...press(onPress, label)}
      height={30}
      px={8}
      gap={9}
      rounded={7}
      items="center"
      style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
      hoverStyle={active ? undefined : { background: paint.rowHover }}
    >
      <Icon size={14} color={active ? paint.ink : paint.dim} />
      <SizableText
        fontSize={13}
        fontWeight={active ? '600' : '400'}
        style={{ color: active ? paint.ink : paint.mute }}
        numberOfLines={1}
      >
        {label}
      </SizableText>
    </XStack>
  )
}
