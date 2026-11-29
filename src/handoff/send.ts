/**
 * Send a handoff: the one sequence every surface that hands work out runs.
 *
 *   1. `createHandoff` — the record of who owns it and what happens next;
 *   2. `track`, when given — the tracker issue for the work (a board write),
 *      before anyone is told, so a refusal stops the handoff;
 *   3. the `@owner` message posted in the room the work is handed off in, so a
 *      bot is woken and a person is told;
 *   4. `addHandoffRecord` — the Approval Inbox and the room's strip show it.
 *
 * A `track` that throws stops the send before anyone is told: nothing is
 * recorded. A message that does not post with no board write records nothing
 * either. But a message that does not post AFTER the board took the issue is
 * not thrown away: the issue exists and names its owner, so the handoff is
 * recorded, and `HandoffNotPosted` tells the caller only the message is
 * missing; `retryHandoffPost` sends that same message again, filing nothing.
 *
 * Filing on a board, as the chat does it:
 *
 *   sendHandoff({ ...input, issueKey: project.identifier }, post, {
 *     track: async (meta) => ({
 *       issueId: await board.add('progress', input.title, {
 *         description: formatHandoff(input.brief, meta),
 *         assigneeId: input.owner.id,
 *         labels: handoffLabels([], meta.approvalState, false),
 *         project: project.id,
 *       }),
 *     }),
 *   })
 *
 * `Source.add` answers the created issue's id, so the record links to that
 * issue (and the store holds no second, chat-only copy of it).
 */
import {
  createHandoff,
  handoffChatMessage,
  handoffNextAction,
  type HandoffMeta,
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
  /** The room the `@owner` message is posted in. */
  room: { id: string; name: string }
  /** The tracker key the work is filed under, named in the message and kept on the record. */
  issueKey?: string
  /** The message the handoff was made from, when there is one. */
  sourceMessageId?: string
}

/** What `track` filed: the issue, and its key when the board only knows it now. */
export type Tracked = { issueId?: string; issueKey?: string } | void

/**
 * Hand work off. `post` writes one message to a room and answers whether it
 * landed; it is the caller's transport (the workspace store's
 * `sendWorkspaceMessage`, for instance). Resolves to the record now in the inbox.
 */
export async function sendHandoff(
  input: HandoffSend,
  post: (roomId: string, text: string) => Promise<boolean>,
  opts: { track?: (meta: HandoffMeta) => Promise<Tracked>; now?: number } = {},
): Promise<HandoffRecord> {
  const now = opts.now ?? Date.now()
  const meta = createHandoff({
    owner: input.owner,
    handedOffBy: input.handedOffBy,
    approvalRequired: input.approvalRequired,
    nextAction: input.nextAction,
    sourceRoomId: input.room.id,
    sourceRoomName: input.room.name,
    sourceMessageId: input.sourceMessageId,
    now,
  })
  // The board first: a refused write stops the handoff before anyone is told,
  // and the message then names the key of the issue that really exists.
  const tracked = opts.track ? await opts.track(meta) : undefined
  const issueId = tracked?.issueId
  const issueKey = tracked?.issueKey ?? input.issueKey
  const text = handoffChatMessage({
    title: input.title,
    owner: input.owner,
    brief: input.brief,
    approvalRequired: input.approvalRequired,
    nextAction: handoffNextAction(meta),
    issueKey,
  })
  const landed = await post(input.room.id, text)
  if (!landed && !issueId) {
    throw new Error(`The handoff did not reach ${input.owner.name}; nothing was assigned.`)
  }
  const record: HandoffRecord = {
    id: `chat:${input.room.id}:${now}`,
    ...(issueId ? { issueId } : {}),
    ...(issueKey ? { issueKey } : {}),
    title: input.title,
    body: input.brief,
    status: 'progress',
    meta,
    updatedAt: now,
  }
  addHandoffRecord(record)
  if (!landed) throw new HandoffNotPosted(record, input.room.id, text, input.owner.name)
  return record
}

/** The board took the issue and the handoff is recorded, but its `@owner` message did not post. */
export class HandoffNotPosted extends Error {
  readonly record: HandoffRecord
  readonly roomId: string
  readonly text: string
  constructor(record: HandoffRecord, roomId: string, text: string, owner: string) {
    super(`Filed ${record.issueKey ?? 'the issue'} for ${owner}, but the message didn't post. Retry posting.`)
    this.name = 'HandoffNotPosted'
    this.record = record
    this.roomId = roomId
    this.text = text
  }
}

/** Post a recorded handoff's message again. Files and records nothing new. */
export async function retryHandoffPost(
  missed: HandoffNotPosted,
  post: (roomId: string, text: string) => Promise<boolean>,
): Promise<HandoffRecord> {
  if (!(await post(missed.roomId, missed.text))) throw missed
  return missed.record
}
