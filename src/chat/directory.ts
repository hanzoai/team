/**
 * The team directory: everyone on the space's roster, as people and bots.
 *
 * Pure, so the grouping is tested in Node. The person/bot line is `isBot`'s
 * (bots.ts) and nobody else's.
 */
import { isBot } from './bots.ts'

export type Kind = 'person' | 'bot'
export type Filter = 'all' | Kind

export interface Group<T> {
  kind: Kind
  title: 'People' | 'Bots'
  members: T[]
}

/**
 * Every row is drawn and counted, so the directory and the sidebar's
 * "N agents · M humans" never disagree. Retired members never reach the
 * roster (workspace/mappers.ts drops them); an agent that is merely offline
 * stays, and says so.
 */
type Member = { id: string; name: string; bot?: boolean | null }

const byName = <T extends Member>(a: T, b: T): number => a.name.localeCompare(b.name)

/** How many of each kind a filter chip can count. */
export const counts = (roster: readonly Member[]): Record<Filter, number> => {
  const bot = roster.filter(isBot).length
  return { all: roster.length, bot, person: roster.length - bot }
}

/**
 * The directory's sections: People, then Bots, each by name.
 *
 * A section the filter asked for is kept even when empty, so "no bots here" is
 * said rather than shown as a blank page; a section the filter did not ask for
 * is not drawn.
 */
export const directory = <T extends Member>(roster: readonly T[], filter: Filter = 'all'): Group<T>[] => {
  const all = [...roster]
  const groups: Group<T>[] = [
    { kind: 'person', title: 'People', members: all.filter((m) => !isBot(m)).sort(byName) },
    { kind: 'bot', title: 'Bots', members: all.filter(isBot).sort(byName) },
  ]
  return groups.filter((g) => filter === 'all' || g.kind === filter)
}
