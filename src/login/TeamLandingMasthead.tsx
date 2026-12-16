import { SizableText, XStack, YStack } from '@hanzo/ui'
import { Menu, Moon, Sun, X } from '@hanzogui/lucide-icons-2'
import { useEffect, useState } from 'react'

import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'

const SITE = 'https://hanzo.ai'

export const PRIMARY_NAV = [
  { label: 'Team', href: '#top' },
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '#pricing' },
] as const

export const ECOSYSTEM_NAV = [
  { label: 'App', href: 'https://hanzo.app' },
  { label: 'Bot', href: 'https://hanzo.bot' },
  { label: 'Platform', href: 'https://platform.hanzo.ai' },
  { label: 'Docs', href: 'https://docs.hanzo.ai' },
] as const

export function TeamLandingMasthead({
  isLight,
  showInlineNav,
  onToggleTheme,
}: {
  isLight: boolean
  showInlineNav: boolean
  onToggleTheme: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (showInlineNav && menuOpen) setMenuOpen(false)
  }, [showInlineNav, menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <>
      <XStack
        render="header"
        height={60}
        width="100%"
        shrink={0}
        items="center"
        justify="space-between"
        gap={12}
        borderBottomWidth={1}
        style={{
          borderBottomColor: paint.rule,
          backgroundColor: isLight
            ? 'color-mix(in srgb, var(--team-ground) 84%, transparent)'
            : 'color-mix(in srgb, var(--team-landing-bg) 84%, transparent)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          position: 'sticky' as const,
          top: 0,
          zIndex: 50,
          paddingInline: 'clamp(20px, 2.5vw, 36px)',
          boxSizing: 'border-box',
        }}
        data-slot="landing-masthead"
      >
        <XStack items="center" gap={20} shrink={0}>
          <a
            href={`${SITE}/`}
            aria-label="hanzo"
            data-slot="wordmark"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: paint.ink,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: '-0.04em',
              lineHeight: 1,
              transform: 'translateY(-0.04em)',
              textDecoration: 'none',
            }}
          >
            hanzo
          </a>

          {showInlineNav ? (
            <XStack render="nav" aria-label="Hanzo Team navigation" items="center" gap={2} shrink={0}>
              {PRIMARY_NAV.map((item, idx) => (
                <a key={item.label} href={item.href} style={{ textDecoration: 'none' }}>
                  <XStack
                    height={32}
                    px={10}
                    rounded={round.pill}
                    items="center"
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText
                      fontSize={13}
                      fontWeight="500"
                      style={{ color: idx === 0 ? paint.ink : paint.mute, whiteSpace: 'nowrap' }}
                    >
                      {item.label}
                    </SizableText>
                  </XStack>
                </a>
              ))}
              <YStack width={1} height={14} mx={6} style={{ backgroundColor: paint.rule }} />
              {ECOSYSTEM_NAV.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <XStack
                    height={32}
                    px={10}
                    rounded={round.pill}
                    items="center"
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={13} fontWeight="400" style={{ color: paint.mute, whiteSpace: 'nowrap' }}>
                      {item.label}
                    </SizableText>
                  </XStack>
                </a>
              ))}
            </XStack>
          ) : null}
        </XStack>

        <XStack items="center" gap={8} shrink={0}>
          <XStack
            {...press(onToggleTheme, 'Toggle light or dark theme')}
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
              <SizableText fontSize={13} fontWeight="600" style={{ color: paint.composerAccentInk, whiteSpace: 'nowrap' }}>
                Sign in
              </SizableText>
            </XStack>
          </a>
          {!showInlineNav ? (
            <XStack
              {...press(() => setMenuOpen((prev) => !prev), menuOpen ? 'Close navigation menu' : 'Open navigation menu')}
              width={34}
              height={34}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              justify="center"
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              data-testid="team-mobile-nav-trigger"
            >
              {menuOpen ? <X size={16} color={paint.ink} /> : <Menu size={16} color={paint.ink} />}
            </XStack>
          ) : null}
        </XStack>
      </XStack>

      {!showInlineNav && menuOpen ? (
        <YStack
          render="nav"
          aria-label="Mobile navigation"
          width="100%"
          px={20}
          py={12}
          gap={4}
          borderBottomWidth={1}
          style={{
            borderBottomColor: paint.rule,
            backgroundColor: isLight ? paint.ground : 'var(--team-landing-bg)',
            position: 'sticky' as const,
            top: 60,
            zIndex: 49,
          }}
          data-testid="team-mobile-nav-drawer"
        >
          {[...PRIMARY_NAV, ...ECOSYSTEM_NAV].map((item) => {
            const external = item.href.startsWith('http')
            return (
              <a
                key={item.label}
                href={item.href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noreferrer' : undefined}
                onClick={() => setMenuOpen(false)}
                style={{ textDecoration: 'none', display: 'block' }}
              >
                <XStack height={40} px={10} rounded={10} items="center" hoverStyle={{ background: paint.hover }}>
                  <SizableText fontSize={14} fontWeight="500" style={{ color: paint.ink }}>
                    {item.label}
                  </SizableText>
                </XStack>
              </a>
            )
          })}
        </YStack>
      ) : null}
    </>
  )
}
