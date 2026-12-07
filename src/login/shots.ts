/**
 * The landing's product pictures: captures of the real app, one per theme, written by
 * `scripts/landing-shots.ts`. Every one shows fixture rows, so each is labelled Demo.
 */
export type Shot = { name: string; alt: string }

const shot = (name: string, alt: string): Shot => ({ name, alt })

/** The capture of `shot` in `theme`. */
export const shotSrc = (shot: Shot, theme: 'light' | 'dark'): string => `/landing/${shot.name}.${theme}.webp`

export const SHOTS = {
  home: shot('home', 'The Team home: one prompt bar beside recent channels and docs'),
  chat: shot('chat', 'A Team channel with a thread between a person and an agent'),
  mail: shot('mail', 'The Team inbox'),
  tasks: shot('tasks', 'The Team task board'),
  docs: shot('docs', 'A Team doc'),
  calendar: shot('calendar', 'The Team calendar'),
  calls: shot('calls', 'A Team channel, its huddle rooms one press away'),
  agents: shot('agents', 'The Team agents and routines view'),
  crm: shot('crm', 'The Team CRM, open to beta accounts'),
  sheets: shot('sheets', 'A Team spreadsheet'),
  canvas: shot('canvas', 'The Team canvas'),
} as const
