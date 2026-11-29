/**
 * Send a handoff: the one sequence every surface that hands work out runs.
 *
 *   1. `createHandoff` — the record of who owns it and what happens next;
 *   2. the `@owner` message posted in the room the work is handed off in, so a
 *      bot is woken and a person is told (skipped when there is no room, e.g.
 *      work you assign to yourself);
 *   3. `addHandoffRecord` — the Approval Inbox and the room's strip show it.
 *
 * A message that does not post fails the whole send: nothing is recorded as
 * handed off that its owner was never told about.
 */
import {
  createHandoff,
  handoffChatMessage,
  handoffNextAction,
  type HandoffOwner,
  type HandoffRecord,
} from './handoff.ts'
import { addHandoffRecord } from './store.ts'

export interface HandoffSend {
  /** What is handed off, one line. */
  title: string
  /** Context and acceptance criteria. */
  brief: string
  /** Who owns it; build it with `ownerOf` (chat/bots.ts) so its kind is `isBot`'s. */
  owner: HandoffOwner
  /** Who is handing it off, as a name. */
  handedOffBy: string
  approvalRequired: boolean
  /** The next step; defaults to the owner's. */
  nextAction?: string
  /** The room the `@owner` message is posted in. Absent: nothing is posted. */
  room?: { id: string; name: string }
  /** The message the handoff was made from, when there is one. */
  sourceMessageId?: string
}

/**
 * Hand work off. `post` writes one message to a room and answers whether it
 * landed; it is the caller's transport (the workspace store's
 * `sendWorkspaceMessage`, for instance). Resolves to the record now in the inbox.
 */
export async function sendHandoff(
  input: HandoffSend,
  post: (roomId: string, text: string) => Promise<boolean>,
  now: number = Date.now(),
): Promise<HandoffRecord> {
  const meta = createHandoff({
    owner: input.owner,
    handedOffBy: input.handedOffBy,
    approvalRequired: input.approvalRequired,
    nextAction: input.nextAction,
    sourceRoomId: input.room?.id,
    sourceRoomName: input.room?.name,
    sourceMessageId: input.sourceMessageId,
    now,
  })
  if (input.room) {
    const text = handoffChatMessage({
      title: input.title,
      owner: input.owner,
      brief: input.brief,
      approvalRequired: input.approvalRequired,
      nextAction: handoffNextAction(meta),
    })
    if (!(await post(input.room.id, text))) {
      throw new Error(`The handoff did not reach ${input.owner.name}; nothing was assigned.`)
    }
  }
  const record: HandoffRecord = {
    id: `${input.room ? `chat:${input.room.id}` : `self:${input.owner.id}`}:${now}`,
    title: input.title,
    body: input.brief,
    status: 'progress',
    meta,
    updatedAt: now,
  }
  addHandoffRecord(record)
  return record
}
