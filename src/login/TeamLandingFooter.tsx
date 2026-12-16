import { SizableText, XStack, YStack } from '@hanzo/ui'

import { HanzoLogoMark } from '~/shell/HanzoLogoMark.tsx'
import { paint } from '~/theme/theme.ts'
import { HANZO_SKILL_URL } from './landingData.ts'
import { START } from './start.ts'

const SITE = 'https://hanzo.ai'
const DOCS = 'https://docs.hanzo.team'
const SOURCE = 'https://factory.hanzo.ai/hanzoai/team'

export function TeamLandingFooter({ isLight, skillUrl = HANZO_SKILL_URL }: { isLight: boolean; skillUrl?: string }) {
  return (
    <YStack
      render="footer"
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
            One open-source obsidian workspace unifying email, chat, tasks, docs, calls, CRM, and AI agents on Hanzo Cloud.
          </SizableText>
          <SizableText fontSize={11.5} style={{ color: paint.dim }}>
            © 2026 Hanzo AI Inc. · Techstars &apos;17
          </SizableText>
        </YStack>

        <XStack flexWrap="wrap" gap={44}>
          <FooterColumn
            title="Workspace"
            links={[
              ['Pulse & Home', '/home'],
              ['Mail & Triage', '/mail'],
              ['Chat & Channels', '/chat'],
              ['Tasks & Handoffs', '/issues'],
              ['Docs & Wiki', '/spaces'],
              ['Databases & CRM', '/databases'],
            ]}
          />
          <FooterColumn
            title="Ecosystem"
            links={[
              ['Hanzo AI', SITE],
              ['Hanzo Platform', 'https://platform.hanzo.ai'],
              ['Hanzo App', 'https://hanzo.app'],
              ['Hanzo Bot', 'https://hanzo.bot'],
              ['Hanzo Skills', skillUrl],
              ['Documentation', DOCS],
            ]}
          />
          <FooterColumn
            title="Company"
            links={[
              ['Create a team ($20/mo)', START],
              ['Book a demo', `${SITE}/contact?product=team`],
              ['Source (Factory)', SOURCE],
              ['Status', 'https://status.hanzo.ai'],
              ['Terms', `${SITE}/terms`],
              ['Privacy', `${SITE}/privacy`],
            ]}
          />
        </XStack>
      </XStack>
    </YStack>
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
