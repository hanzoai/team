/**
 * The signed-out Team landing: a page of full-screen panes (`@hanzo/ui/marketing`).
 *
 * Nine Courses, one idea each. Sign-in is not here: the buttons go to `/login`,
 * where the Hanzo IAM card lives. Layout, type and controls are the kit's; this
 * file only says which words go in which pane.
 */
import { Theme } from '@hanzo/gui'
import {
  Action,
  Chip,
  Course,
  Display,
  Eyebrow,
  Footer,
  HanzoFooterSignature,
  Lede,
  Mosaic,
  Slab,
  Title,
  type FooterColumn,
  type SlabProps,
} from '@hanzo/ui/marketing'
import { useRef, useState, type ReactNode } from 'react'

import { useHanzoPreferences } from '~/settings/preferences.ts'
import { HanzoLogoMark } from '~/shell/HanzoLogoMark.tsx'
import { paint } from '~/theme/theme.ts'

import {
  ACCOUNT_FACTS,
  DOINGS,
  GRID,
  HANZO_SKILL_URL,
  MAIL_FACTS,
  type Fact,
} from './landingData.ts'
import { useReveal } from './reveal.tsx'
import { SHOTS, shotSrc, type Shot } from './shots.ts'
import { START } from './start.ts'

const SITE = 'https://hanzo.ai'
const DOCS = 'https://docs.hanzo.team'
const SIGN_IN = '/login'
const SOURCE = 'https://factory.hanzo.ai/hanzoai/team'

/** A pane that arrives once. */
const Pane = ({ children, ...slab }: SlabProps & { children?: ReactNode }) => (
  <Slab data-pane="" {...slab}>
    {children}
  </Slab>
)

/** Ink, then grey: the heading and the body are one size and one sentence run. */
const Said = ({ ink, grey }: { ink: string; grey?: string }) => (
  <Title>
    {ink}
    {grey ? (
      <>
        {' '}
        <Title render="span" color="$soft">
          {grey}
        </Title>
      </>
    ) : null}
  </Title>
)

/**
 * The product, framed without cropping inside its pane. Both captures are in the page; the
 * theme class on `<html>` hides the other one (tokens.css), and a hidden lazy image is never
 * fetched.
 *
 * Uses `objectFit: 'contain'` inside an explicit 16:9 frame (never `objectFit: 'cover'` or a
 * horizontal crop offset) and renders the `Demo` chip in a dedicated non-overlapping bar above
 * the frame so the workspace sidebar (`Home`, `Last hour`, user avatar) and top tab bar are
 * never clipped or overlapped at any viewport width (mobile · duo · laptop · desktop).
 */
const Picture = ({ shot, inset = false, eager = false }: { shot: Shot; inset?: boolean; eager?: boolean }) => (
  <div
    data-slot="landing-picture"
    style={{
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      width: '100%',
      height: '100%',
      flex: inset ? 1 : undefined,
      minWidth: 0,
      minHeight: 0,
      padding: inset ? 0 : 'clamp(12px, 2vw, 24px)',
      gap: 10,
      boxSizing: 'border-box',
    }}
  >
    <div
      data-slot="landing-picture-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        flexShrink: 0,
      }}
    >
      <Chip px={12} bg="$background">
        Demo
      </Chip>
    </div>
    <div
      data-slot="landing-picture-frame"
      style={{
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
        maxHeight: '100%',
        aspectRatio: '16 / 9',
        borderRadius: inset ? 12 : 10,
        border: '1px solid var(--border)',
        background: 'var(--background)',
      }}
    >
      {(['light', 'dark'] as const).map((theme) => (
        <img
          key={theme}
          data-shot={theme}
          src={shotSrc(shot, theme)}
          alt={shot.alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : undefined}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            objectPosition: 'center center',
            display: 'block',
          }}
        />
      ))}
    </div>
  </div>
)

const Facts = ({ facts }: { facts: readonly Fact[] }) => (
  <div style={{ display: 'grid', gap: 16 }}>
    {facts.map(({ icon: Icon, name, line }) => (
      <div key={name} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 12, alignItems: 'start' }}>
        <Icon size={20} color={paint.mute} />
        <Lede>
          <Lede render="span" color="$ink">
            {name}.
          </Lede>{' '}
          {line}
        </Lede>
      </div>
    ))}
  </div>
)

const Signs = ({ hero = false }: { hero?: boolean }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
    <Action fill href={SIGN_IN} data-testid="landing-signup-cta">
      Get started
    </Action>
    <Action href={hero ? SOURCE : DOCS} target="_blank" rel="noreferrer">
      {hero ? 'View source' : 'Docs'}
    </Action>
  </div>
)

const FOOTER: readonly FooterColumn[] = [
  {
    id: 'team',
    title: 'Team',
    links: [
      { label: 'Create a team', href: START },
      { label: 'Book a demo', href: `${SITE}/contact?product=team`, out: true },
      { label: 'Download', href: `${SITE}/download`, out: true },
    ],
  },
  {
    id: 'hanzo',
    title: 'Hanzo',
    links: [
      { label: 'Hanzo AI', href: SITE, out: true },
      { label: 'Hanzo App', href: 'https://hanzo.app', out: true },
      { label: 'Hanzo Bot', href: 'https://hanzo.bot', out: true },
      { label: 'Hanzo Cloud', href: 'https://cloud.hanzo.ai', out: true },
      { label: 'Hanzo Skills', href: HANZO_SKILL_URL, out: true },
    ],
  },
  {
    id: 'resources',
    title: 'Resources',
    links: [
      { label: 'Documentation', href: DOCS, out: true },
      { label: 'Source', href: SOURCE, out: true },
      { label: 'Status', href: 'https://status.hanzo.ai', out: true },
    ],
  },
]

export function TeamLanding() {
  const { effectiveTheme } = useHanzoPreferences()
  const page = useRef<HTMLDivElement>(null)
  useReveal(page)
  const [doing, setDoing] = useState(0)
  const current = DOINGS[doing] ?? DOINGS[0]

  return (
    <Theme name={effectiveTheme}>
      <div
        ref={page}
        data-testid="team-landing-page"
        data-theme={effectiveTheme}
        style={{ height: '100dvh', width: '100%', overflowY: 'auto', overflowX: 'hidden', background: 'var(--background)', color: paint.ink }}
      >
        <Mosaic>
          {/* 1 — the door */}
          <Course tracks="mast" data-testid="landing-course">
            <Pane justify="space-between" gap={48}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <HanzoLogoMark size={24} />
                <Eyebrow>Hanzo Team</Eyebrow>
              </div>
              <div style={{ display: 'grid', gap: 24 }}>
                <Display>Work together with AI.</Display>
                <Lede>Discuss the work, track what’s next, and bring an agent into the conversation when you need one.</Lede>
                <Signs hero />
              </div>
            </Pane>
            <Pane media>
              <Picture shot={SHOTS.home} eager />
            </Pane>
          </Course>

          {/* 2 — what it is */}
          <Course tracks="whole" data-testid="landing-course">
            <Pane justify="space-between" gap={32}>
              <Said
                ink="Chat, tasks and docs share one place."
                grey="Mention an agent in a channel or message it directly without leaving the workspace."
              />
              <Picture inset shot={SHOTS.chat} />
            </Pane>
          </Course>

          {/* 3 — mail */}
          <Course tracks="halves" data-testid="landing-course">
            <Pane media>
              <Picture shot={SHOTS.mail} />
            </Pane>
            <Pane justify="space-between" gap={32}>
              <Said ink="Mail in three views." grey="Triage from the keyboard." />
              <Facts facts={MAIL_FACTS} />
            </Pane>
          </Course>

          {/* 4 — what you do */}
          <Course tracks="fifths" data-testid="landing-course">
            <Pane justify="space-between" gap={32}>
              <Eyebrow>In Team, you</Eyebrow>
              <div style={{ display: 'grid', gap: 12 }} role="group" aria-label="What you do in Team">
                {DOINGS.map((d, i) => (
                  <Title
                    key={d.say}
                    render="button"
                    type="button"
                    aria-pressed={i === doing}
                    onClick={() => setDoing(i)}
                    color={i === doing ? '$ink' : '$soft'}
                    bg="transparent"
                    borderWidth={0}
                    p={0}
                    cursor="pointer"
                    style={{ textAlign: 'left' }}
                  >
                    {d.say}
                  </Title>
                ))}
              </div>
            </Pane>
            <Pane media>
              <Picture shot={current.shot} />
            </Pane>
          </Course>

          {/* 5 — agents, customers */}
          <Course tracks="halves" data-testid="landing-course">
            <Pane justify="space-between" gap={24}>
              <Picture inset shot={SHOTS.agents} />
              <Said ink="Agents run routines." grey="Schedule them, pause them, run them now." />
            </Pane>
            <Pane justify="space-between" gap={24}>
              <Picture inset shot={SHOTS.crm} />
              <Said ink="Customers sit beside the work." grey="People, companies and the pipeline, in the same account." />
            </Pane>
          </Course>

          {/* 6 — sheets, canvas */}
          <Course tracks="halves" data-testid="landing-course">
            <Pane justify="space-between" gap={24}>
              <Picture inset shot={SHOTS.sheets} />
              <Said ink="Sheets with formulas." grey="Type =SUM, export to CSV." />
            </Pane>
            <Pane justify="space-between" gap={24}>
              <Picture inset shot={SHOTS.canvas} />
              <Said ink="A canvas that links back." grey="Cards connect to tasks, docs and channels." />
            </Pane>
          </Course>

          {/* 7 — the account */}
          <Course tracks="whole" data-testid="landing-course">
            <Pane justify="space-between" gap={48}>
              <Said ink="One account for the whole team." grey="Hanzo IAM signs everyone in; roles decide who can invite." />
              <Facts facts={ACCOUNT_FACTS} />
            </Pane>
          </Course>

          {/* 8 — everything, one line each */}
          <Course tracks="whole" data-testid="landing-course">
            <Pane justify="space-between" gap={48}>
              <Eyebrow>What is in Team</Eyebrow>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 32 }}>
                {GRID.map(({ icon: Icon, name, line }) => (
                  <div key={name} style={{ display: 'grid', gap: 8 }}>
                    <Icon size={20} color={paint.mute} />
                    <Title quiet>{name}</Title>
                    <Lede>{line}</Lede>
                  </div>
                ))}
              </div>
            </Pane>
          </Course>

          {/* 9 — close */}
          <Course tracks="whole" data-testid="landing-course" $wide={{ minH: 0 }}>
            <Pane gap={24} items="center" justify="center">
              <HanzoLogoMark size={28} />
              <Title>Bring your team and your agents.</Title>
              <Signs />
            </Pane>
          </Course>
        </Mosaic>
        <Footer
          columns={FOOTER}
          copyright="© 2026 Hanzo AI Inc."
          legal={[
            { label: 'Terms', href: `${SITE}/terms`, out: true },
            { label: 'Privacy', href: `${SITE}/privacy`, out: true },
          ]}
          signature={<HanzoFooterSignature />}
        />
      </div>
    </Theme>
  )
}
