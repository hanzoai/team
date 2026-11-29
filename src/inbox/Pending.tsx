/**
 * The pending-approval queue and its honest states, the one way every screen
 * shows it (Home's "Waiting on a decision", the Inbox's Approvals view).
 *
 * Board-derived handoffs are only known once the board is read, so the count
 * and "none waiting" are said only then; while it reads, "Loading the board…";
 * when it is refused, what could not be read, why, and Try again.
 */
import { SizableText, XStack, YStack } from '@hanzo/ui'

import { retryBoard, useBoardView, usePendingApprovals } from '~/handoff/store.ts'
import { press } from '~/shell/press.ts'
import { paint, ring } from '~/theme/theme.ts'
import { ApprovalCard } from './ApprovalCard.tsx'

/** How many approvals are waiting, or undefined until the board has been read. */
export function usePendingCount(): number | undefined {
  const approvals = usePendingApprovals()
  return useBoardView().status.phase === 'ready' ? approvals.length : undefined
}

/** The queue: its cards, then the board's state in words. `testId` names the refusal (`<testId>-error`). */
export function PendingApprovals({ testId }: { testId: string }) {
  const approvals = usePendingApprovals()
  const { status } = useBoardView()
  return (
    <>
      {approvals.length > 0 ? (
        <YStack rounded={14} borderWidth={1} overflow="hidden" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
          {approvals.map((rec) => (
            <ApprovalCard key={rec.id} record={rec} />
          ))}
        </YStack>
      ) : null}
      {status.phase === 'error' ? (
        <Refused testId={`${testId}-error`} what="Couldn't read the board" why={status.message} onRetry={retryBoard} />
      ) : status.phase === 'loading' ? (
        approvals.length === 0 ? <Quiet>Loading the board…</Quiet> : null
      ) : approvals.length === 0 ? (
        <Quiet>No handoffs are waiting on an approval.</Quiet>
      ) : null}
    </>
  )
}

/** A quiet line in a card: loading, or nothing there. */
export function Quiet({ children }: { children: string }) {
  return (
    <YStack p={18} rounded={14} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
      <SizableText fontSize={13} style={{ color: paint.dim }}>
        {children}
      </SizableText>
    </YStack>
  )
}

/** A read that was refused: what could not be shown, why, and a way to try again. */
export function Refused({ what, why, onRetry, testId }: { what: string; why: string; onRetry: () => void; testId: string }) {
  return (
    <YStack
      p={18}
      gap={8}
      rounded={14}
      borderWidth={1}
      items="flex-start"
      role="alert"
      data-testid={testId}
      style={{ backgroundColor: paint.card, borderColor: paint.border }}
    >
      <XStack items="center" gap={6} flexWrap="wrap">
        <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
          {what}
        </SizableText>
        <SizableText fontSize={13} style={{ color: paint.dim }}>
          ·
        </SizableText>
        <XStack {...press(onRetry, 'Try again')} rounded={6} focusVisibleStyle={ring}>
          <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink, textDecorationLine: 'underline' }}>
            Try again
          </SizableText>
        </XStack>
      </XStack>
      <SizableText fontSize={12} style={{ color: paint.dim }}>
        {why}
      </SizableText>
    </YStack>
  )
}
