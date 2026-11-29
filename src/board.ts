/**
 * The board's source over the space plane.
 *
 * Split out of `serve.tsx` (which still introduces it to the regions) so the
 * write path can be tested without React: every import here is relative.
 */
import { Category, Class, Priority as PriorityNum, findPerson, nameOf, ref, whose, type Component, type Issue as Doc, type Person as Human, type Project, type Status, type Tag } from './data/model.ts'
import type { Plane } from './data/socket.ts'
import { components, issues, move, opening, people, project as readProject, projects, statuses, tags } from './data/tracker.ts'
import { attach, remove as removeDoc, unless, update as updateDoc, type Write } from './data/write.ts'
import { localBoardSource } from './workspace/board.ts'
import type { Issue, IssuePatch, Person, Priority, Source as Board, Status as Column } from './tracker/board/model.ts'

/** A platform category, as the board spells it. */
const COLUMN: Record<string, Column> = {
  [Category.backlog]: 'backlog',
  [Category.todo]: 'todo',
  [Category.doing]: 'progress',
  [Category.done]: 'done',
  [Category.cancelled]: 'done',
}

/** The platform ranks priority 0..4; the board names the four it draws. */
const RANK = [undefined, 'urgent', 'high', 'medium', 'low'] as const

const PRIORITY_CODE: Record<Priority, number> = {
  urgent: PriorityNum.urgent,
  high: PriorityNum.high,
  medium: PriorityNum.medium,
  low: PriorityNum.low,
}

/**
 * Completion, 0..1.
 *
 * Time reported against time estimated, which is the only completion the model
 * actually holds — there is no percentage field, and inventing one from the
 * status would draw a ring that says nothing. An issue with no estimate reads
 * as zero rather than as full, because unknown is nearer to nothing done than
 * to everything done.
 */
const done = (issue: Doc): number => {
  const estimate = issue.estimation ?? 0
  if (estimate <= 0) return 0
  return Math.max(0, Math.min(1, (issue.reportedTime ?? 0) / estimate))
}

const isBotPerson = (who: Human): boolean => {
  const rec = who as Record<string, unknown>
  const mixin = rec['contact:mixin:Employee']
  const pos =
    typeof rec.position === 'string'
      ? rec.position
      : mixin && typeof mixin === 'object' && typeof (mixin as Record<string, unknown>).position === 'string'
        ? String((mixin as Record<string, unknown>).position)
        : ''
  return pos === 'Agent'
}

/** A platform person, as the board draws one. */
export const face = (who: Human): Person => ({
  id: who._id,
  name: nameOf(who),
  face: who.avatar ?? undefined,
  bot: isBotPerson(who) || undefined,
})

/**
 * Everyone on a card: the assignee first, then the rest of the collaborators.
 *
 * Order is the whole point — the assignee is the one face that must survive
 * being the only one shown.
 */
export const crew = (issue: Pick<Doc, 'assignee' | 'collaborators'>, crowd: readonly Human[]): Person[] => {
  const ids = [issue.assignee, ...(issue.collaborators ?? [])].filter((id): id is string => !!id)
  const seen = new Set<string>()
  const out: Person[] = []
  for (const id of ids) {
    const who = findPerson(crowd, id)
    if (!who) {
      // Somebody holds it whom this space cannot name (left, or not readable).
      // Say so rather than drop them: dropped, the card reads "Unassigned".
      // The id stays the REAL one, so anything that writes this person back
      // (a handoff's owner) writes what was there; only the name is ours.
      // Only the assignee: an unnamed collaborator adds nothing a reader can use.
      if (id === issue.assignee && !seen.has(id)) {
        seen.add(id)
        out.push({ id, name: UNKNOWN_MEMBER })
      }
      continue
    }
    if (seen.has(who._id)) continue
    seen.add(who._id)
    out.push(face(who))
  }
  return out
}

export const UNKNOWN_MEMBER = 'Unknown member'

/** What the board reads, gathered once per revision rather than once per card. */
type World = {
  columns: Map<string, Column>
  crowd: readonly Human[]
  words: Map<string, string[]>
  parts: Map<string, string>
  project: Project | undefined
  projects: Map<string, Project>
}

const card = (issue: Doc, world: World): Issue => ({
  id: issue._id,
  key: ref(world.project ?? world.projects.get(issue.space), issue),
  title: issue.title,
  description: issue.description,
  projectId: issue.space,
  status: world.columns.get(issue.status) ?? 'backlog',
  priority: RANK[issue.priority] ?? undefined,
  labels: world.words.get(issue._id) ?? [],
  done: done(issue),
  people: crew(issue, world.crowd),
  dueDate: issue.dueDate ?? null,
  origin: issue.component ? named(world.parts.get(issue.component)) : undefined,
  files: issue.attachments ?? 0,
  replies: issue.comments ?? 0,
})

/** A component the board can name, or nothing at all — never a placeholder
 *  standing where a name was expected. */
const named = (label: string | undefined) => (label ? { name: label } : undefined)

/** Which board column each of a space's statuses belongs to. */
export const columnsOf = (rows: Status[]) =>
  new Map(rows.map((c) => [c._id, COLUMN[c.category] ?? 'backlog'] as const))

/**
 * Opening an issue in a project.
 *
 * The identifier is the project's sequence plus one. The platform allocates it
 * inside a conditional apply so two people creating at once cannot both take
 * it; that shape is not reachable through a single transaction, so this is
 * optimistic and the server is the authority. A collision shows up as two cards
 * sharing an identifier — visible, and recoverable, unlike a lost card.
 *
 * On a board that spans every project the issue goes where the person chose
 * (`patch.project`), and with no choice it goes nowhere: guessing a project
 * files work somewhere nobody looks.
 */
const adder = (plane: Plane, space?: string) => async (to: Column, title: string, patch?: IssuePatch): Promise<string> => {
  const targetSpace = space ?? patch?.project
  if (!targetSpace) throw new Error('Choose a project for this issue.')
  const [work, columns, project] = await Promise.all([
    issues(plane, targetSpace),
    statuses(plane, targetSpace),
    readProject(plane, targetSpace),
  ])
  const target = columns.find((c) => (COLUMN[c.category] ?? 'backlog') === to) ?? columns[0]
  if (!target) throw new Error(`this project has no ${to} column`)
  const number = Math.max(project?.sequence ?? 0, ...work.map((i) => i.number)) + 1
  const priority = patch?.priority ? PRIORITY_CODE[patch.priority] : 0
  const by = plane.account ?? ''
  const more: Record<string, unknown> = {}
  if (patch?.description !== undefined) more.description = patch.description
  if (patch?.dueDate !== undefined) more.dueDate = patch.dueDate
  if (patch?.assigneeId) {
    const crowd = await people(plane)
    const resolved = findPerson(crowd, patch.assigneeId)?._id ?? patch.assigneeId
    more.assignee = resolved
    more.collaborators = [resolved]
  }
  const opened = opening(by, targetSpace, { title, status: target._id, priority, number, after: work.find((i) => i.status === target._id) }, more)
  const id = opened.objectId
  const labels = (patch?.labels ?? []).map((label) =>
    attach(targetSpace, by, Class.tag, { id, cls: Class.issue, collection: 'labels' }, { tag: `tag-${label.toLowerCase()}`, title: label }),
  )
  // One apply: the issue never lands without its brief, owner or labels.
  if (!(await plane.apply(unless(by, [], [opened, ...labels])))) throw new Error('The tracker refused the new issue.')
  const [fresh, marks] = await Promise.all([issues(plane, targetSpace), labels.length ? tags(plane) : Promise.resolve([] as Tag[])])
  const created = fresh.find((i) => i._id === id)
  const labelsKept = (marks as Tag[]).filter((t) => t.attachedTo === id).length >= labels.length
  if (!created || !labelsKept) throw new Error(`"${title}" may not have saved. The board shows what it holds now.`)
  return id
}

/** The fields of one issue a patch changes, as the platform names them. */
const fieldsOf = async (plane: Plane, held: Doc, patch: IssuePatch): Promise<Partial<Doc>> => {
  const fields: Partial<Doc> = {}
  if (patch.title !== undefined) fields.title = patch.title
  if (patch.description !== undefined) fields.description = patch.description
  if (patch.priority !== undefined) {
    fields.priority = patch.priority ? PRIORITY_CODE[patch.priority] : 0
  }
  if (patch.done !== undefined) {
    const est = held.estimation && held.estimation > 0 ? held.estimation : 100
    fields.estimation = est
    fields.reportedTime = Math.round(Math.max(0, Math.min(1, patch.done)) * est)
  }
  if (patch.assigneeId !== undefined) {
    const crowd = await people(plane)
    const resolved = patch.assigneeId ? (findPerson(crowd, patch.assigneeId)?._id ?? patch.assigneeId) : null
    fields.assignee = resolved
    const rest = (held.collaborators ?? []).filter((c) => c !== resolved)
    fields.collaborators = resolved ? [resolved, ...rest] : rest
  }
  if (patch.dueDate !== undefined) fields.dueDate = patch.dueDate
  if (patch.replies !== undefined) fields.comments = patch.replies
  if (patch.status !== undefined) {
    const cols = await statuses(plane, held.space)
    const target = cols.find((c) => (COLUMN[c.category] ?? 'backlog') === patch.status)
    if (!target) throw new Error(`This project has no ${patch.status} column. Nothing was written.`)
    fields.status = target._id
  }
  return fields
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * Change one issue: its fields and its labels, as ONE conditional apply.
 *
 * One transaction means one admission check and one hold of the space's write
 * lock, so a refusal refuses the whole change and nothing interleaves. The
 * server's apply reports success without saying whether each write inside it
 * landed (apps/team txapply.go), so the change is read back: a change the
 * tracker did not keep is an error, never a quiet success.
 */
const updater = (plane: Plane, space?: string) => async (id: string, patch: IssuePatch): Promise<void> => {
  const work = await issues(plane, space)
  const held = work.find((i) => i._id === id)
  if (!held) throw new Error('This issue is no longer on the board (moved or deleted). Nothing was written.')
  const by = plane.account ?? ''
  const fields = await fieldsOf(plane, held, patch)
  const writes: Write[] = []
  if (Object.keys(fields).length > 0) writes.push(updateDoc(held, by, fields as Record<string, unknown>))
  if (patch.labels !== undefined) {
    const existing = (await tags(plane)).filter((t) => t.attachedTo === id)
    for (const old of existing) writes.push(removeDoc(old, by))
    for (const label of patch.labels) {
      writes.push(
        attach(held.space, by, Class.tag, { id, cls: Class.issue, collection: 'labels' }, { tag: `tag-${label.toLowerCase()}`, title: label }),
      )
    }
  }
  if (writes.length === 0) return
  if (!(await plane.apply(unless(by, [], writes)))) throw new Error('The tracker refused the change.')

  const [after, marks] = await Promise.all([issues(plane, space), patch.labels !== undefined ? tags(plane) : Promise.resolve([])])
  const kept = after.find((i) => i._id === id)
  const fieldsKept = !!kept && Object.entries(fields).every(([k, v]) => same((kept as unknown as Record<string, unknown>)[k], v))
  const labelsKept =
    patch.labels === undefined ||
    same(
      (marks as Tag[]).filter((t) => t.attachedTo === id).map((t) => t.title).sort(),
      [...patch.labels].sort(),
    )
  if (!fieldsKept || !labelsKept) {
    // Someone else may have edited the issue after this write; the doc cannot
    // say whose change is on it, so this does not claim the write failed.
    throw new Error('The change may not have saved. The board shows what it holds now.')
  }
}

/**
 * The board's source over the space plane.
 *
 * `watch` re-reads on every transaction the plane broadcasts, which is how a
 * card somebody else moved arrives — and how a card THIS browser moved arrives,
 * because the server echoes a write back to the session that made it. One path,
 * so the two cannot disagree.
 *
 * `mine` narrows it to the issues assigned to the person on this connection,
 * which is what My issues is. Narrowed here, once, so the board, the list and
 * the timeline cannot each decide differently what "mine" means.
 */
export const board = (plane: Plane, space?: string, mine = false): Board => ({
  watch(next, fail) {
    let live = true
    // Reads overlap when broadcasts arrive close together; one asked earlier
    // can answer later. Only a read newer than the last one drawn may draw.
    let asked = 0
    let drawn = 0
    const read = () => {
      const ticket = ++asked
      void Promise.all([
        statuses(plane, space),
        issues(plane, space),
        people(plane),
        tags(plane),
        components(plane),
        projects(plane),
      ])
        .then(async ([columns, work, crowd, marks, parts, allProjects]) => {
          if (!live) return
          const project = space && work.length ? await readProject(plane, space) : undefined
          if (!live || ticket < drawn) return
          drawn = ticket
          const words = new Map<string, string[]>()
          for (const t of marks as Tag[]) {
            const held = words.get(t.attachedTo)
            if (held) held.push(t.title)
            else words.set(t.attachedTo, [t.title])
          }
          const world: World = {
            columns: columnsOf(columns as Status[]),
            crowd,
            words,
            parts: new Map((parts as Component[]).map((c) => [c._id, c.label])),
            project,
            projects: new Map((allProjects as Project[]).map((p) => [p._id, p])),
          }
          const account = (plane.account ?? '').replace(/^hanzo:/, '')
          const mePerson = mine ? findPerson(crowd, account) : undefined
          const shown = mine
            ? work.filter((issue) => Boolean(issue.assignee && mePerson && whose(mePerson, issue.assignee)))
            : work
          next(shown.map((issue) => card(issue, world)))
        })
        .catch((e: unknown) => live && ticket >= drawn && fail(e instanceof Error ? e : new Error(String(e))))
    }
    read()
    const stop = plane.watch(read)
    return () => {
      live = false
      stop()
    }
  },
  add: adder(plane, space),
  async move(id, to, before) {
    const work = await issues(plane, space)
    const held = work.find((i) => i._id === id)
    if (!held) throw new Error('no issue to move')
    const columns = await statuses(plane, held.space)
    const target = columns.find((c) => (COLUMN[c.category] ?? 'backlog') === to)
    if (!target) throw new Error('no column to move into')
    const column = work.filter((i) => i.status === target._id && i._id !== id)
    const at = before ? column.findIndex((i) => i._id === before) : column.length
    const cut = at < 0 ? column.length : at
    await move(plane, plane.account ?? '', held, target._id, {
      before: column[cut - 1],
      after: column[cut],
    })
  },
  update: updater(plane, space),
  async remove(id) {
    const work = await issues(plane, space)
    const held = work.find((i) => i._id === id)
    if (!held) return
    await plane.write(removeDoc(held, plane.account ?? ''))
  },
})

/**
 * The one source handoff writes go to: the live board, or the local scratch
 * board in guest mode. A single registrar picks it, so the drawer and the inbox
 * approve through the same writer as the board they show.
 */
export const handoffSource = (cloud: Board | null, guest: boolean): Board | null => cloud ?? (guest ? localBoardSource : null)
