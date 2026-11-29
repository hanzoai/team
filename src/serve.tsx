/**
 * Where the data door meets the regions, and the only module that knows both.
 *
 * Each region states the shape it needs — the board a `Source` of issues, the
 * inbox a `Source` of notes — and `src/data` states what the plane holds.
 * Neither imports the other, which is what keeps them independent; something
 * has to introduce them, and this is deliberately the second-smallest file in
 * the tree after `routes.tsx`.
 *
 * The mapping lives here rather than in either side because it is a fact about
 * the PAIR: a platform `IssueStatus.category` becoming the word `progress` is
 * not something the tracker knows or something the model states.
 */
import { useEffect, useMemo } from 'react'

import { whose, type Person as Human, type Project } from '~/data/model.ts'
import { see as seeNotice, notices, placeIndex } from '~/data/notice.ts'
import { useRead, type Read } from '~/data/query.ts'
import { useSpace, type Standing } from '~/data/space.tsx'
import { issues, keys, people, projects, statuses } from '~/data/tracker.ts'
import { buildNote } from '~/inbox/build.ts'
import { serve, useUnseen } from '~/inbox/feed.ts'
import {
  publishBoardIssues,
  setBoardStatus,
  useBoardView,
  setHandoffSpace,
  syncBoardHandoffs,
  usePendingApprovals,
} from '~/handoff/store.ts'
import { setNotices, setTodo } from '~/shell'
import type { Standby } from '~/tracker/board/standby.ts'
import type { Person, Source as Board } from '~/tracker/board/model.ts'
import { useSession } from '~/data/session.tsx'
import { board, columnsOf, face, handoffSource } from './board.ts'

/**
 * The board's backend, or null while no space is open.
 *
 * `project` names one project's board; without it the board is every project
 * this person can see. The connection is already the workspace, so that is the
 * only scope a caller ever states. `mine` narrows it to this person's issues.
 */
export const useBoard = (project?: string, mine = false): Board | null => {
  const { plane, current } = useSpace()
  return useMemo(
    () => (plane && current ? board(plane, project, mine) : null),
    [plane, current, project, mine],
  )
}

/**
 * The people a board offers and its head shows: everyone in the space, or a
 * private project's members.
 *
 * A project the whole space can see is the whole space's to work on, so its
 * board offers everyone; reading its member list instead left a new project's
 * assignee picker empty. A private project's members are named by account
 * (what the server checks them against) or, on older rows, by person, and
 * `whose` finds the person either way.
 */
export const useCrew = (project?: string): Person[] => {
  const { plane } = useSpace()
  const crowd = useRead(keys.people(), () => people(plane!), { enabled: !!plane })
  const all = useRead(keys.projects(), () => projects(plane!), { enabled: !!plane })
  const held = project ? (all.data ?? []).find((p) => p._id === project) : undefined
  const everyone = crowd.data ?? []
  const rows = held?.private
    ? everyone.filter((p) => (held.members ?? []).some((m) => whose(p, m)))
    : everyone
  return rows.map((p: Human) => face(p))
}

/**
 * What every region reads before a space is open.
 *
 * One mapping, so the board and the inbox beside it can never disagree about
 * which of the three it is — an endless skeleton over a refusal and a refusal
 * over a space still opening are the two ways this goes wrong, and they go
 * wrong in opposite directions.
 */
export const standingIs = (standing: Standing): Standby =>
  standing === 'refused' ? 'refused' : standing === 'homeless' ? 'nowhere' : 'opening'

/** Every project this person is in, in three phases. */
export const useProjects = (): Read<Project[]> => {
  const { plane } = useSpace()
  return useRead(keys.projects(), () => projects(plane!), { enabled: !!plane })
}

/** A project by id, for whoever has to name one. */
export const useProject = (id?: string): Project | undefined => {
  const all = useProjects()
  return id ? (all.data ?? []).find((p) => p._id === id) : undefined
}

/**
 * Hand the inbox its backend.
 *
 * The feed keeps one source at module scope, so this is an effect rather than a
 * value — and it re-runs on a space change, because a feed read in one space is
 * not true in another.
 */
export const Serve = () => {
  const { plane, current, standing } = useSpace()
  useEffect(() => {
    // Always serve, even with nothing to serve from: what it is handed says
    // which of the three states it is, from the same mapping the board reads.
    if (!plane || !current) {
      const held = standingIs(standing)
      const answer =
        held === 'refused'
          ? () => Promise.reject(new Error('Your workspace is not answering.'))
          : held === 'nowhere'
            ? () => Promise.resolve([])
            : () => new Promise<never>(() => {})
      serve({ list: answer, see: () => Promise.resolve() })
      return
    }
    const space = current.uuid
    serve({
      async list() {
        const [rows, crowd] = await Promise.all([
          notices(plane, space),
          people(plane),
        ])
        const where = await placeIndex(plane, space, crowd, rows)
        return rows.map((row) => buildNote(row, crowd, where))
      },
      async see(id: string) {
        const rows = await notices(plane, space)
        const row = rows.find((r) => r._id === id)
        if (row && !row.isViewed) await seeNotice(plane, plane.account ?? '', row)
      },
    })
  }, [plane, current, standing])

  return (
    <>
      <HandoffsBridge />
      <Waiting />
      <Left />
    </>
  )
}

/** Keeps the Approval Inbox synced with every handed-off issue in the open space. */
const HandoffsBridge = () => {
  const { guest } = useSession()
  const { current, standing } = useSpace()
  const source = handoffSource(useBoard(), guest)
  const space = current?.uuid ?? 'default'
  const { attempt } = useBoardView()
  const held = source ? null : standingIs(standing)
  useEffect(() => {
    // No board to read still says which of the three it is, as the feed does.
    if (held === 'nowhere') publishBoardIssues([])
    else if (held === 'refused') setBoardStatus({ phase: 'error', message: 'Your workspace is not answering.' })
  }, [held])
  useEffect(() => {
    // The space first: setting it clears the board's records, so it must
    // precede this watch's first sync rather than land after it and wipe it.
    setHandoffSpace(space)
    if (!source) return
    setBoardStatus({ phase: 'loading' })
    return source.watch(
      (next) => {
        syncBoardHandoffs(next, source)
        publishBoardIssues(next)
      },
      (err) => setBoardStatus({ phase: 'error', message: err.message || 'The board could not be read.' }),
    )
  }, [source, attempt, space])
  return null
}

/**
 * The bell's mark.
 *
 * The count has to be right while the panel is CLOSED, so it is read from the
 * feed rather than reported by the panel — a number that only moved while
 * somebody was looking at it is a stale mark exactly when it matters.
 */
const Waiting = () => {
  const waiting = useUnseen()
  const pendingApprovals = usePendingApprovals().length
  useEffect(() => setNotices(waiting + pendingApprovals), [waiting, pendingApprovals])
  return null
}

/**
 * The rail's gauge: what share of the work is still to do.
 *
 * A fact about the tracker, painted on a column the tracker does not own, so it
 * is published into the shell's sink rather than imported by the rail. Nothing
 * to count is nothing to say, and the gauge draws an em-dash rather than a
 * confident zero.
 */
const Left = () => {
  const { plane } = useSpace()
  const columns = useRead(keys.statuses(), () => statuses(plane!), { enabled: !!plane })
  const work = useRead(keys.issues(), () => issues(plane!), { enabled: !!plane })
  const where = columnsOf(columns.data ?? [])
  const rows = work.data ?? []
  const left = rows.filter((i) => where.get(i.status) !== 'done').length
  const share = rows.length ? Math.round((left / rows.length) * 100) : null

  useEffect(() => setTodo(share), [share])
  return null
}
