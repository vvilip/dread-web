export type ReaderKey = 'next' | 'prev' | 'down' | 'up' | 'first' | 'last'

const KEYS: Record<string, ReaderKey> = {
  ArrowRight: 'next',
  PageDown: 'next',
  ArrowLeft: 'prev',
  PageUp: 'prev',
  ArrowDown: 'down',
  ArrowUp: 'up',
  Home: 'first',
  End: 'last',
}

const SCROLL_SHARE = 0.15

export function readerKey({ key, shiftKey }: { key: string; shiftKey: boolean }): ReaderKey | null {
  if (key === ' ') return shiftKey ? 'prev' : 'next'
  return KEYS[key] ?? null
}

export function arrowScroll({
  scrollTop,
  clientHeight,
  scrollHeight,
  direction,
}: {
  scrollTop: number
  clientHeight: number
  scrollHeight: number
  direction: 1 | -1
}): { top: number } | { page: 1 | -1 } {
  const bottom = Math.max(0, scrollHeight - clientHeight)
  if (direction === 1 && scrollTop >= bottom - 1) return { page: 1 }
  if (direction === -1 && scrollTop <= 1) return { page: -1 }
  const top = scrollTop + direction * Math.round(clientHeight * SCROLL_SHARE)
  return { top: Math.min(bottom, Math.max(0, top)) }
}
