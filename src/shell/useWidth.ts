/**
 * How wide a region is, the one way this app asks.
 *
 * It starts at the window's width (the only number there is before the first
 * layout) and follows the region's own layout after that, so a shell, a stage
 * and a dialog all answer "how much room do I have" the same way.
 */
import { useCallback, useState } from 'react'

type Layout = { nativeEvent: { layout: { width: number } } }

export const useWidth = (): readonly [number, (e: Layout) => void] => {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  const onLayout = useCallback((e: Layout) => setWidth(e.nativeEvent.layout.width), [])
  return [width, onLayout] as const
}
