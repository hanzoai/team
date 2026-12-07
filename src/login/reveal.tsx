import { useLayoutEffect, type RefObject } from 'react'

/**
 * A pane arrives once: transform and opacity only, 640ms, ease [0.16, 1, 0.3, 1].
 * Off under prefers-reduced-motion, where a pane is simply there.
 * Panes opt in with `data-pane`; one observer serves the page.
 */
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'
const MS = 640

export function useReveal(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const page = root.current
    if (!page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panes = Array.from(page.querySelectorAll<HTMLElement>('[data-pane]'))
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const pane = entry.target as HTMLElement
          pane.style.opacity = '1'
          pane.style.transform = 'none'
          watch.unobserve(pane)
        }
      },
      { threshold: 0.08 },
    )
    for (const pane of panes) {
      pane.style.opacity = '0'
      pane.style.transform = 'translateY(24px)'
      pane.style.transition = `opacity ${MS}ms ${EASE}, transform ${MS}ms ${EASE}`
      watch.observe(pane)
    }
    return () => watch.disconnect()
  }, [root])
}
