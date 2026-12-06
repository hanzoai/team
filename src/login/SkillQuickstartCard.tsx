import { SizableText, XStack, YStack } from '@hanzo/ui'
import { Check, Copy, ExternalLink, Terminal } from '@hanzogui/lucide-icons-2'
import { useState } from 'react'

import { press } from '~/shell/press.ts'
import { paint, round } from '~/theme/theme.ts'
import { HANZO_SKILL_URL, TEAM_SKILL_PROMPT } from './landingData.ts'

/**
 * Monochrome agent skill manifest quickstart bar (verified live canonical URL).
 */
export function SkillQuickstartCard() {
  const [copied, setCopied] = useState(false)

  const copyPrompt = () => {
    void navigator.clipboard?.writeText(TEAM_SKILL_PROMPT).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <YStack
      width="100%"
      maxW={820}
      p={16}
      rounded={14}
      borderWidth={1}
      gap={10}
      style={{ backgroundColor: paint.card, borderColor: paint.border }}
      data-testid="landing-skill-cta"
    >
      <XStack items="center" justify="space-between" flexWrap="wrap" gap={8}>
        <XStack items="center" gap={7}>
          <Terminal size={14} color={paint.mute} />
          <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
            Add Hanzo Team to any AI agent
          </SizableText>
        </XStack>
        <a
          href={HANZO_SKILL_URL}
          target="_blank"
          rel="noreferrer"
          style={{ textDecoration: 'none' }}
          data-testid="landing-skill-link"
        >
          <XStack items="center" gap={5}>
            <SizableText fontSize={12} style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>
              hanzoskills.com/hanzo.md
            </SizableText>
            <ExternalLink size={12} color={paint.dim} />
          </XStack>
        </a>
      </XStack>

      <XStack
        width="100%"
        px={12}
        py={9}
        gap={10}
        rounded={10}
        borderWidth={1}
        items="center"
        justify="space-between"
        flexWrap="wrap"
        style={{ backgroundColor: paint.ground, borderColor: paint.rule }}
      >
        <SizableText
          flex={1}
          minW={220}
          fontSize={12.5}
          lineHeight={19}
          style={{
            color: paint.ink,
            fontFamily: 'var(--font-mono)',
            overflowWrap: 'anywhere',
          }}
          data-testid="landing-skill-prompt"
        >
          {TEAM_SKILL_PROMPT}
        </SizableText>
        <XStack
          {...press(copyPrompt, copied ? 'Copied skill prompt' : 'Copy skill prompt')}
          height={30}
          px={12}
          gap={6}
          rounded={round.pill}
          borderWidth={1}
          items="center"
          shrink={0}
          style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
          hoverStyle={{ background: paint.hover }}
          data-testid="landing-skill-copy"
        >
          {copied ? <Check size={12} color={paint.ink} /> : <Copy size={12} color={paint.mute} />}
          <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
            {copied ? 'Copied' : 'Copy'}
          </SizableText>
        </XStack>
      </XStack>
    </YStack>
  )
}
