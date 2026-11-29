/**
 * "Message not sent · Send again" for a handoff whose `@owner` message never
 * posted, wherever the handoff is shown (the room's strip, the approval card).
 */
import { SizableText, XStack } from '@hanzo/ui'
import { useState } from 'react'

import type { HandoffRecord } from '~/handoff/handoff.ts'
import { resendHandoffPost } from '~/handoff/store.ts'
import { press } from '~/shell/press.ts'
import { paint, ring } from '~/theme/theme.ts'
import { sendWorkspaceMessage } from '~/workspace/store.ts'

/**
 * How a handoff's message is posted. It owns its retry (Send again), so a
 * refusal leaves no failed bubble with a second, separate Try again.
 */
export const postHandoffMessage = async (roomId: string, text: string): Promise<boolean> =>
  Boolean(await sendWorkspaceMessage(roomId, text, { ownRetry: true }))

/**
 * A handoff whose `@owner` message never posted: says so, and Send again posts
 * that one message (once; it files nothing). The one way to re-post it.
 */
export function NotSent({ record }: { record: HandoffRecord }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <XStack items="center" gap={6} shrink={0} data-testid="handoff-not-sent" role="status">
      <SizableText fontSize={11.5} style={{ color: paint.alert }}>
        {err ?? 'Message not sent'}
      </SizableText>
      <XStack
        {...press(() => {
          if (busy) return
          setBusy(true)
          setErr(null)
          void resendHandoffPost(record, postHandoffMessage)
            .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)))
            .finally(() => setBusy(false))
        }, 'Send again')}
        px={7}
        py={2}
        rounded={5}
        borderWidth={1}
        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
        focusVisibleStyle={ring}
      >
        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
          {busy ? 'Sending…' : 'Send again'}
        </SizableText>
      </XStack>
    </XStack>
  )
}
