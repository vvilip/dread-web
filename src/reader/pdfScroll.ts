const OFFSET_STEP = 0.01

interface PageMetrics {
  pageTop: number
  pageHeight: number
}

export function pageOffset({
  scrollTop,
  pageTop,
  pageHeight,
}: PageMetrics & { scrollTop: number }): number {
  if (pageHeight <= 0) return 0
  const raw = (scrollTop - pageTop) / pageHeight
  return Math.round(Math.min(1, Math.max(0, raw)) * 10_000) / 10_000
}

export function scrollTopFor({
  offset,
  pageTop,
  pageHeight,
}: PageMetrics & { offset: number }): number {
  return Math.round(pageTop + offset * pageHeight)
}

export function offsetChanged(previous: number, next: number): boolean {
  return Math.abs(next - previous) >= OFFSET_STEP - 1e-9
}
