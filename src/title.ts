import { brand } from './data/brand.ts'
import { sectionAt } from './shell/sections.ts'

/** The tab title for a pathname: the section as the rail names it, then the product. */
export const titleFor = (pathname: string): string => {
  const product = `Hanzo ${brand.title}`
  const section = sectionAt(pathname)?.label
  return section ? `${section} — ${product}` : product
}
