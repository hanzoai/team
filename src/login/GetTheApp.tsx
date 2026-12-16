import { SizableText, XStack } from '@hanzo/ui'
import { Apple, FileText, GitBranch, Globe, Monitor, Smartphone } from '@hanzogui/lucide-icons-2'

import { paint, round } from '~/theme/theme.ts'

const SITE = 'https://hanzo.ai'
const SOURCE = 'https://factory.hanzo.ai/hanzoai/team'

/** The hero's "Get the app" chips and source links (signed-out landing). */
const APPS = [
  { label: 'Desktop', href: `${SITE}/download`, Icon: Monitor },
  { label: 'iOS', href: `${SITE}/download#ios`, Icon: Apple },
  { label: 'Android', href: `${SITE}/download#android`, Icon: Smartphone },
]
const SOURCES = [
  { label: 'Factory source', href: SOURCE, Icon: GitBranch },
  { label: 'Docs', href: 'https://docs.hanzo.team', Icon: FileText },
  { label: 'Hanzo AI', href: SITE, Icon: Globe },
]

/** Under the signed-out landing hero (centred on a narrow window): the apps to download, then where the source and docs live. */
export function GetTheApp({ center = false }: { center?: boolean }) {
  return (
    <XStack
      items="center"
      flexWrap="wrap"
      justify={center ? 'center' : 'space-between'}
      width="100%"
      pt={18}
      style={{ borderTop: `1px solid ${paint.border}`, rowGap: 12, columnGap: 20 }}
      data-testid="landing-hero-get"
    >
      {/* Each group wraps as a whole, so a narrow column never strands one icon on its own line. */}
      <XStack items="center" gap={8} flexWrap="wrap" justify={center ? 'center' : 'flex-start'}>
        <SizableText fontSize={12} fontWeight="500" style={{ color: paint.dim, marginRight: 4 }}>
          Get the app
        </SizableText>
        {APPS.map(({ label, href, Icon }) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
            <XStack
              height={30}
              px={11}
              gap={6}
              items="center"
              rounded={round.pill}
              borderWidth={1}
              style={{ borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <Icon size={13} color={paint.mute} />
              <SizableText fontSize={12.5} style={{ color: paint.ink }}>
                {label}
              </SizableText>
            </XStack>
          </a>
        ))}
      </XStack>
      <XStack items="center" gap={2}>
        {SOURCES.map(({ label, href, Icon }) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label} style={{ textDecoration: 'none' }}>
            <XStack width={30} height={30} items="center" justify="center" rounded={round.pill} hoverStyle={{ background: paint.hover }}>
              <Icon size={15} color={paint.mute} />
            </XStack>
          </a>
        ))}
      </XStack>
    </XStack>
  )
}
