export interface Box {
  top: number
  bottom: number
  left: number
  right: number
}

const GAP = 10
const MARGIN = 12

export function placeNear(
  target: Box,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number } {
  const below = target.bottom + GAP
  const top =
    below + size.height + MARGIN <= viewport.height || target.top - GAP - size.height < MARGIN
      ? below
      : target.top - GAP - size.height
  const centered = (target.left + target.right) / 2 - size.width / 2
  const left = Math.min(Math.max(MARGIN, centered), viewport.width - MARGIN - size.width)
  return { top, left: Math.max(MARGIN, left) }
}
