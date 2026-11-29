/**
 * Send a handoff: the one sequence every surface that hands work out runs.
 *
 *   1. `createHandoff` — the record of who owns it and what happens next;
 *   2. the `@owner` message posted in the room the work is handed off in, so a
 *      bot is woken and a person is told;
 *   3. `track`, when given — the tracker issue for the work (a board write);
 *   4. `addHandoffRecord` — the Approval Inbox and the room's strip show it.
 *
 * A message that does not post, or a `track` that throws, fails the whole
 * send: nothing is recorded as handed off that its owner was never told about
 * or that was meant to be on a board and is not.
 *
 * Filing on a board, as the chat does it:
 *
 *   sendHandoff({ ...input, issueKey: project.identifier }, post, {
 *     track: (meta) =>
 *       board.add('progress', input.title, {
 *         description: formatHandoff(input.brief, meta),
 *         assigneeId: input.owner.id,
 *         labels: handoffLabels([], meta.approvalState, false),
 *         project: project.id,
 *       }),
 *   })
 *
 * `Source.add` answers nothing, so that record carries the key and no issue id;
 * a writer that knows the new issue's id returns `{ issueId }` and the record
 * links to it.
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
  const text = handoffChatMessage({
    title: input.title,
    owner: input.owner,
    brief: input.brief,
    approvalRequired: input.approvalRequired,
    nextAction: handoffNextAction(meta),
    issueKey: input.issueKey,
  })
  if (!(await post(input.room.id, text))) {
    throw new Error(`The handoff did not reach ${input.owner.name}; nothing was assigned.`)
  }
  const tracked = opts.track ? await opts.track(meta) : undefined
  const issueId = tracked?.issueId
  const issueKey = tracked?.issueKey ?? input.issueKey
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
  return record
}
