const PDF_ANCHOR = /^pdf:([1-9]\d*):(\d+)-(\d+)$/

export interface PdfAnchor {
  page: number
  start: number
  end: number
}

export interface TextPoint {
  node: number
  offset: number
}

export interface Span {
  start: number
  end: number
}

export function formatPdfAnchor({ page, start, end }: PdfAnchor): string {
  return `pdf:${page}:${start}-${end}`
}

export function parsePdfAnchor(anchor: string): PdfAnchor | null {
  const match = PDF_ANCHOR.exec(anchor)
  if (!match) return null
  const [page, start, end] = match.slice(1).map(Number) as [number, number, number]
  return start < end ? { page, start, end } : null
}

export function offsetOf(lengths: readonly number[], point: TextPoint): number {
  const before = lengths.slice(0, point.node).reduce((sum, length) => sum + length, 0)
  return before + Math.min(Math.max(0, point.offset), lengths[point.node] ?? 0)
}

export function pointAt(
  lengths: readonly number[],
  offset: number,
  bias: 'start' | 'end',
): TextPoint | null {
  let before = 0
  for (const [node, length] of lengths.entries()) {
    const after = before + length
    const inside =
      bias === 'start' ? offset >= before && offset < after : offset > before && offset <= after
    if (inside) return { node, offset: offset - before }
    before = after
  }
  if (bias === 'end' && offset === 0 && lengths.length > 0) return { node: 0, offset: 0 }
  return null
}

export function trimSpan(text: string, start: number, end: number): Span | null {
  let from = start
  let to = end
  while (from < to && /\s/.test(text.charAt(from))) from += 1
  while (to > from && /\s/.test(text.charAt(to - 1))) to -= 1
  return from < to ? { start: from, end: to } : null
}
