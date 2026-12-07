/**
 * Hanzo Team Public Editorial Landing Page (`/` signed-out & `/landing` preview)
 *
 * 3-column obsidian editorial layout:
 * - Left sticky navigation rail (`Search ⌘F`, theme toggle, Home, Wall of love,
 *   Top features, Main benefits, More features)
 * - Center display hero ("Multiplayer for superintelligence."), dual pill CTAs,
 *   interactive monochrome halftone dot-matrix showcase cycling through real Hanzo Team
 *   & built-in Agent rooms, authentic Hanzo trust bar, and live feature detail cards
 * - Right sticky action & downloads rail (`Sign Up →`, `Book a demo`, Downloads, Links)
 */
import { Theme } from '@hanzo/gui'
import { Input, SizableText, XStack, YStack } from '@hanzo/ui'
import { SignInPanel } from '@hanzo/ui/auth/panel'
import {
  ArrowRight,
  FileText,
  Github,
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
import { HanzoLogoMark } from '~/shell/Rail.tsx'
import { press } from '~/shell/press.ts'
import { useWidth } from '~/shell/useWidth.ts'
import { paint, round } from '~/theme/theme.ts'
import { setAppearanceMode } from '~/workspace/store.ts'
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
import { GetTheApp } from './GetTheApp.tsx'
import { SkillQuickstartCard } from './SkillQuickstartCard.tsx'
import { START } from './start.ts'

const SITE = 'https://hanzo.ai'


export function TeamLanding() {
  const { standing, depart, enterGuest, request } = useSession()
  const { effectiveTheme } = useHanzoPreferences()
  const [viewportWidth, onLayout] = useWidth()
  const isLight = effectiveTheme === 'light'
  const showRails = viewportWidth >= 1080
  const showDividers = viewportWidth >= 640
  const signedOut = standing !== 'in'
  // Text beside the sign-in card needs ~680px in the centre column (the rails take 2 x 224px when shown).
  // Text beside the sign-in card needs ~680px in the centre column. Signed out, the right rail's actions move
  // under the text, so only the left rail (224px) takes width.
  const centre = viewportWidth - (showRails ? (signedOut ? 224 : 448) : 0) - 48
  const split = signedOut && centre >= 680
  const rightRail = showRails && !split
  const [activeTabId, setActiveTabId] = useState<string>('mail')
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

  const activeScreenshot = activeFeature?.screenshot ?? activeTab.screenshot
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
    if (standing === 'in') {
      window.location.assign('/home')
      return
    }
    const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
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

  // Sign Up, Book a demo, Downloads and Links: in the right rail, or under the hero's description when the
  // sign-in card stands beside it (signed out and wide enough); the right rail then stays out of the way.
  const signUpCta = (
    <XStack
      {...press(startSignUp, 'Join the game')}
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
        Join the game
      </SizableText>
      <ArrowRight size={14} color={paint.composerAccentInk} />
    </XStack>
  )
  const demoCta = (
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
        <a href="https://github.com/hanzoai/team" target="_blank" rel="noreferrer" aria-label="GitHub" style={{ color: 'inherit' }}>
          <Github size={16} color={paint.mute} />
        </a>
        <a href="https://docs.hanzo.team" target="_blank" rel="noreferrer" aria-label="Docs" style={{ color: 'inherit' }}>
          <FileText size={16} color={paint.mute} />
        </a>
        <a href="https://hanzo.ai" target="_blank" rel="noreferrer" aria-label="Hanzo AI" style={{ color: 'inherit' }}>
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
        {/* CANONICAL HANZO TOP MASTHEAD */}
        <XStack
          height={56}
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
            <XStack items="center" gap={22}>
              {[
                ['Features', '#landing-showcase'],
                ['Agents', '#landing-showcase'],
                ['Pricing', START],
                ['Docs', 'https://docs.hanzo.team'],
                ['App', 'https://hanzo.app'],
                ['AI Factory', 'https://hanzo.ai/ai-factory'],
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
            <a href="/login" style={{ textDecoration: 'none' }}>
              <XStack
                height={32}
                px={12}
                rounded={round.pill}
                items="center"
                hoverStyle={{ background: paint.hover }}
              >
                <SizableText fontSize={13} fontWeight="500" style={{ color: paint.ink }}>
                  Sign in
                </SizableText>
              </XStack>
            </a>
            {!showRails ? (
              <XStack
                {...press(startSignUp, 'Join the game')}
                height={32}
                px={14}
                gap={5}
                rounded={round.pill}
                items="center"
                style={{ backgroundColor: paint.composerAccent }}
              >
                <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                  Join the game
                </SizableText>
              </XStack>
            ) : null}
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
            top: 56,
            height: 'calc(100dvh - 56px)',
            overflowY: 'auto',
          }}
          data-testid="landing-left-rail"
        >
          {/* Search ⌘F + Theme Toggle */}
          <XStack items="center" gap={8}>
            <XStack
              flex={1}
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
          </XStack>

          {/* Primary Links */}
          <YStack gap={2}>
            <LandingNavRow
              icon={Home}
              label="Home"
              active={activeFeatureId === 'home-nav'}
              onPress={() => {
                setActiveFeatureId('home-nav')
                setActiveTabId('mail')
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

        {/* CENTER COLUMN: Editorial Hero + Vibrant Interactive Product Showcase */}
        <YStack flex={1} minW={0} items="center" px={24} pt={54} pb={64} gap={36}>
          {/* Editorial Display Hero. Signed out, it is laid out like hanzo.bot: title and line on the
              left, the sign-in card every Hanzo site shares (@hanzo/ui/auth/panel) on the right; on a
              narrow window the card sits under the text. Signed in, the centred hero keeps its CTAs. */}
          <XStack
            width="100%"
            maxW={split ? 960 : 680}
            items="center"
            justify="center"
            gap={split ? 40 : 28}
            flexWrap={split ? 'nowrap' : 'wrap'}
            data-testid="landing-hero"
          >
          <YStack items={split ? 'flex-start' : 'center'} gap={18} flex={split ? 1 : undefined} minW={0} width={split ? undefined : '100%'}>
            <SizableText
              fontSize={viewportWidth < 480 ? 34 : split ? 46 : 52}
              lineHeight={viewportWidth < 480 ? 39 : split ? 51 : 57}
              fontWeight="600"
              style={{
                color: paint.ink,
                fontFamily: 'var(--team-display-font)',
                letterSpacing: viewportWidth < 480 ? -1.2 : -1.8,
                textAlign: split ? 'left' : 'center',
              }}
              data-testid="landing-hero-title"
            >
              Multiplayer for superintelligence.
            </SizableText>

            <SizableText
              fontSize={17}
              lineHeight={26}
              style={{
                color: paint.mute,
                textAlign: split ? 'left' : 'center',
                maxWidth: 540,
              }}
            >
              Intelligence is no longer single-player.
            </SizableText>

            <SizableText fontSize={17} lineHeight={26} style={{ color: paint.ink, textAlign: split ? 'left' : 'center' }}>
              Every model. Every agent. Every human.
            </SizableText>

            <SizableText fontSize={17} lineHeight={26} style={{ color: paint.mute, textAlign: split ? 'left' : 'center' }}>
              One shared world.
            </SizableText>

            {split ? (
              <YStack gap={22} pt={10} width="100%" items="flex-start" data-testid="landing-hero-actions">
                {signUpCta}
                {demoCta}
                <GetTheApp />
              </YStack>
            ) : null}

            {signedOut ? null : (
            <XStack items="center" justify="center" flexWrap="wrap" gap={12} pt={6}>
              <XStack
                {...press(startSignUp, 'Join the game')}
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
                  Join the game
                </SizableText>
              </XStack>

              <a
                href={`${SITE}/contact?product=team`}
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: 'none' }}
              >
                <XStack
                  height={42}
                  px={24}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  justify="center"
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  hoverStyle={{ background: paint.hover }}
                >
                  <SizableText fontSize={14} fontWeight="500" style={{ color: paint.ink }}>
                    Book a demo
                  </SizableText>
                </XStack>
              </a>
            </XStack>
            )}
          </YStack>

          {signedOut ? (
            <YStack width="100%" maxW={split ? 360 : 400} shrink={0} data-testid="landing-signin-panel">
              <SignInPanel
                title={`Sign in to Hanzo ${brand.title}`}
                line="Channels, issues, docs, and AI teammates in one workspace."
                request={request}
                termsHref={`${SITE}/terms`}
                privacyHref={`${SITE}/privacy`}
                background={paint.card}
                borderColor={paint.border}
                signup
              />
            </YStack>
          ) : null}

          {/* Narrow: the same actions, centred under the card. */}
          {signedOut && !split ? (
            <YStack width="100%" items="center" gap={20} pt={4} data-testid="landing-hero-actions">
              {signUpCta}
              {demoCta}
              <GetTheApp center />
            </YStack>
          ) : null}
          </XStack>

          {/* Monochrome Halftone Dot-Matrix Showcase Card with Interactive Tab Strip */}
          <YStack
            id="landing-showcase"
            width="100%"
            maxW={860}
            rounded={22}
            pt={20}
            px={24}
            pb={0}
            gap={18}
            borderWidth={1}
            overflow="hidden"
            items="center"
            style={{
              backgroundColor: 'var(--team-landing-stage-bg)',
              backgroundImage: 'var(--team-landing-hero-gradient)',
              backgroundSize: '100% 100%, 16px 16px',
              borderColor: 'var(--team-landing-tab-border)',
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
                  const active = tab.id === activeTab.id && !activeFeature?.screenshot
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
                        style={{ color: active ? paint.composerAccentInk : paint.ink }}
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

            {/* Framed macOS Application Screenshot Window */}
            <YStack
              width="100%"
              rounded={14}
              borderWidth={1}
              overflow="hidden"
              style={{
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                borderColor: paint.border,
                backgroundColor: paint.ground,
                boxShadow: 'var(--team-landing-window-shadow)',
              }}
            >
              {/* Minimal Window Traffic Lights Strip */}
              <XStack
                height={26}
                px={12}
                items="center"
                justify="space-between"
                borderBottomWidth={1}
                style={{ backgroundColor: paint.ground, borderBottomColor: paint.rule }}
              >
                <XStack gap={6} items="center">
                  <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.alert }} />
                  <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.sevInk }} />
                  <YStack width={8} height={8} rounded={round.pill} style={{ backgroundColor: paint.speaking }} />
                </XStack>
                <SizableText fontSize={11} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                  {`hanzo.team / ${activeCaptionTitle.toLowerCase()}`}
                </SizableText>
                <YStack width={36} />
              </XStack>

              <img
                src={activeScreenshot}
                alt={`Hanzo Team — ${activeCaptionTitle}`}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                  aspectRatio: '16 / 10',
                  objectFit: 'cover',
                  objectPosition: 'top left',
                }}
                data-testid="landing-showcase-img"
              />
            </YStack>
          </YStack>

          {/* Trust & Proof Bar (3 Columns) */}
          <XStack
            id="landing-proof"
            width="100%"
            maxW={820}
            pt={8}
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
              <XStack items="center" gap={7}>
                <Github size={19} color={paint.ink} />
                <SizableText fontSize={17} fontWeight="700" style={{ color: paint.ink }}>
                  Apache-2.0 / MIT
                </SizableText>
              </XStack>
              <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                Open source · github.com/hanzoai/team
              </SizableText>
            </YStack>
          </XStack>

          {/* Live Selected Feature Callout */}
          <YStack
            width="100%"
            maxW={820}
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

        {/* RIGHT RAIL: Sticky Sign Up, Demo, Downloads & Links */}
        {rightRail ? (
        <YStack
          width={224}
          shrink={0}
          px={16}
          py={16}
          gap={24}
          style={{
            position: 'sticky' as const,
            top: 56,
            height: 'calc(100dvh - 56px)',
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
        <YStack
          width="100%"
          shrink={0}
          borderTopWidth={1}
          px={28}
          py={44}
          style={{
            borderTopColor: paint.rule,
            backgroundColor: isLight ? paint.ground : 'var(--team-landing-bg)',
            position: 'relative',
            zIndex: 20,
          }}
          data-slot="landing-footer"
        >
          <XStack
            maxW={1160}
            width="100%"
            style={{ marginInline: 'auto' }}
            justify="space-between"
            flexWrap="wrap"
            gap={36}
          >
            {/* Brand Column */}
            <YStack gap={12} maxW={260} minW={200}>
              <XStack items="center" gap={8}>
                <HanzoLogoMark size={20} />
                <SizableText fontSize={20} fontWeight="700" style={{ color: paint.ink, letterSpacing: '-0.04em' }}>
                  hanzo
                </SizableText>
                <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                  Team
                </SizableText>
              </XStack>
              <SizableText fontSize={12.5} lineHeight={19} style={{ color: paint.dim }}>
                The product: Multiplayer for superintelligence. One open-source workspace for humans and AI agents, unifying email, chat, tasks, docs, creative studio, calls, and CRM on Hanzo Cloud.
              </SizableText>
              <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                © 2026 Hanzo AI Inc. · Techstars &apos;17
              </SizableText>
            </YStack>

            {/* Footer Link Columns */}
            <XStack flexWrap="wrap" gap={44}>
              <FooterColumn
                title="Workspace"
                links={[
                  ['Mail & Triage', '/mail'],
                  ['Chat & Channels', '/chat'],
                  ['Tasks & Handoffs', '/issues'],
                  ['Docs & Wiki', '/spaces'],
                  ['2D Canvas', '/canvas'],
                  ['Databases & CRM', '/databases'],
                ]}
              />
              <FooterColumn
                title="Creative Studio"
                links={[
                  ['Design (.fig)', '/studio/design'],
                  ['Photoshop (.psd)', '/studio/photoshop'],
                  ['Illustrator (.ai)', '/studio/illustrator'],
                  ['Spreadsheets', '/studio/spreadsheet'],
                  ['Forms', '/studio/form'],
                  ['Snippets', '/studio/snippet'],
                ]}
              />
              <FooterColumn
                title="Ecosystem"
                links={[
                  ['Hanzo AI', SITE],
                  ['Hanzo App', 'https://hanzo.app'],
                  ['Hanzo Bot', 'https://hanzo.bot'],
                  ['Hanzo Cloud', 'https://cloud.hanzo.ai'],
                  ['Hanzo Skills', HANZO_SKILL_URL],
                  ['Documentation', 'https://docs.hanzo.team'],
                ]}
              />
              <FooterColumn
                title="Company"
                links={[
                  ['Create a team ($20/mo)', START],
                  ['Founders ($99)', `${SITE}/pay/cart?plan=founders-edition`],
                  ['Book a demo', `${SITE}/contact?product=team`],
                  ['Status', 'https://status.hanzo.ai'],
                  ['Terms', `${SITE}/terms`],
                  ['Privacy', `${SITE}/privacy`],
                ]}
              />
            </XStack>
          </XStack>
        </YStack>
      </YStack>
    </Theme>
  )
}

function FooterColumn({
  title,
  links,
}: {
  title: string
  links: ReadonlyArray<readonly [string, string]>
}) {
  return (
    <YStack gap={9} minW={128}>
      <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
        {title}
      </SizableText>
      {links.map(([label, href]) => (
        <a
          key={label}
          href={href}
          target={href.startsWith('http') ? '_blank' : undefined}
          rel={href.startsWith('http') ? 'noreferrer' : undefined}
          style={{ textDecoration: 'none' }}
        >
          <SizableText fontSize={12.5} style={{ color: paint.dim }}>
            {label}
          </SizableText>
        </a>
      ))}
    </YStack>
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
      <SizableText fontSize={13} fontWeight={active ? '600' : '400'} style={{ color: active ? paint.ink : paint.mute }} numberOfLines={1}>
        {label}
      </SizableText>
    </XStack>
  )
}
