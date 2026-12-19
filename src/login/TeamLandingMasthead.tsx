import { SizableText, XStack, YStack } from '@hanzo/ui'
import { Menu, Moon, Sun, X } from '@hanzogui/lucide-icons-2'
import { useEffect, useState } from 'react'

import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'

const SITE = 'https://hanzo.ai'

export function HanzoWordmark() {
  return (
    <span data-size="28" data-slot="wordmark" style={{ display: 'inline-flex', alignItems: 'center', fontSize: 28, lineHeight: 1 }}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2683 722" style={{ height: '0.722em', width: 'auto', display: 'block' }} fill="currentColor" aria-hidden="true">
        <path data-glyph="h" d="M0 710V0H150V240Q172 200 211.0 181.0Q250 162 298 162Q388 162 433.5 219.0Q479 276 479 365V710H329V401Q329 341 310.0 311.0Q291 281 248 281Q202 281 176.0 312.5Q150 344 150 405V710Z"/>
        <path data-glyph="a" d="M709 722Q625 722 573.0 683.5Q521 645 521 576Q521 505 565.5 466.5Q610 428 697 410L870 376Q870 271 779 271Q696 271 681 348L530 341Q545 253 609.5 207.5Q674 162 779 162Q899 162 959.5 219.5Q1020 277 1020 386V569Q1020 592 1027.5 599.5Q1035 607 1050 607H1065V710Q1058 712 1042.5 714.0Q1027 716 1012 716Q971 716 938.5 698.5Q906 681 896 633L894 628Q874 671 826.0 696.5Q778 722 709 722ZM745 619Q801 619 835.5 586.0Q870 553 870 496V470L748 496Q675 510 675 562Q675 619 745 619Z"/>
        <path data-glyph="n" d="M1109 710V174H1244L1247 263Q1269 208 1311.0 185.0Q1353 162 1406 162Q1493 162 1540.5 217.0Q1588 272 1588 365V710H1438V415Q1438 351 1420.5 316.0Q1403 281 1356 281Q1309 281 1284.0 316.0Q1259 351 1259 415V710Z"/>
        <path data-glyph="z" d="M1626 710V592L1921 286H1638V174H2101V292L1801 598H2109V710Z"/>
        <path data-glyph="o" d="M2411 722Q2329 722 2268.0 687.5Q2207 653 2173.0 590.0Q2139 527 2139 442Q2139 357 2173.0 294.5Q2207 232 2268.0 197.0Q2329 162 2411 162Q2493 162 2554.5 197.0Q2616 232 2649.5 294.5Q2683 357 2683 442Q2683 527 2649.5 590.0Q2616 653 2554.5 687.5Q2493 722 2411 722ZM2411 607Q2467 607 2498.0 563.5Q2529 520 2529 442Q2529 364 2498.0 320.5Q2467 277 2411 277Q2355 277 2324.0 320.5Q2293 364 2293 442Q2293 520 2324.0 563.5Q2355 607 2411 607Z"/>
      </svg>
      <span style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>hanzo</span>
    </span>
  )
}

export const TEAM_NAV = [
  { label: 'Features', href: '#features' },
  { label: 'Workspace', href: '#workspace' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Docs', href: 'https://docs.hanzo.team' },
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
          paddingInline: 24,
          boxSizing: 'border-box',
        }}
        data-slot="landing-masthead"
      >
        <a
          href={`${SITE}/`}
          aria-label="hanzo"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            color: paint.ink,
            textDecoration: 'none',
            flexShrink: 0,
          }}
        >
          <HanzoWordmark />
        </a>

        <XStack items="center" gap={8} shrink={0}>
          {showInlineNav ? (
            <XStack render="nav" aria-label="Hanzo Team navigation" items="center" gap={2} mr={4} shrink={0}>
              {TEAM_NAV.map((item) => {
                const external = item.href.startsWith('http')
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target={external ? '_blank' : undefined}
                    rel={external ? 'noreferrer' : undefined}
                    style={{ textDecoration: 'none' }}
                  >
                    <XStack
                      height={32}
                      px={11}
                      rounded={round.pill}
                      items="center"
                      hoverStyle={{ background: paint.hover }}
                    >
                      <SizableText fontSize={13} fontWeight="500" style={{ color: paint.mute, whiteSpace: 'nowrap' }}>
                        {item.label}
                      </SizableText>
                    </XStack>
                  </a>
                )
              })}
            </XStack>
          ) : null}

          <XStack
            {...press(onToggleTheme, 'Toggle light or dark theme')}
            width={32}
            height={32}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            justify="center"
            style={{ backgroundColor: 'transparent', borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
          >
            {isLight ? <Moon size={14} color={paint.mute} /> : <Sun size={14} color={paint.mute} />}
          </XStack>

          <a href="/login" style={{ textDecoration: 'none', borderRadius: 9999 }}>
            <XStack
              height={34}
              px={14}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              justify="center"
              style={{
                backgroundColor: 'transparent',
                borderColor: 'var(--team-landing-outline-border)',
                boxSizing: 'border-box',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              }}
              hoverStyle={{ background: paint.hover }}
              data-testid="masthead-signin"
              data-variant="outline"
            >
              <SizableText
                fontSize={13.5}
                fontWeight="600"
                lineHeight={20}
                style={{ color: paint.ink, whiteSpace: 'nowrap' }}
              >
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
              style={{ backgroundColor: 'transparent', borderColor: paint.border }}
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
          {TEAM_NAV.map((item) => {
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
