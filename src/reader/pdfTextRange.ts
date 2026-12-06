import { offsetOf, pointAt, trimSpan, type Span } from './pdfAnchor'

const HELPER = '.endOfContent'

export function textNodes(layer: Element): Text[] {
  const walker = layer.ownerDocument.createTreeWalker(layer, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(HELPER) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes
}

export function layerText(layer: Element): string {
  return textNodes(layer)
    .map((node) => node.data)
    .join('')
}

export function spanText(layer: Element, start: number, end: number): string {
  const walker = layer.ownerDocument.createTreeWalker(
    layer,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    {
      acceptNode: (node) =>
        node instanceof Element && node.matches(HELPER)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    },
  )
  let text = ''
  let position = 0
  while (position < end && walker.nextNode()) {
    const node = walker.currentNode
    if (node instanceof Text) {
      const from = Math.max(start, position)
      const to = Math.min(end, position + node.length)
      if (from < to) text += node.data.slice(from - position, to - position)
      position += node.length
    } else if (node.nodeName === 'BR' && position > start) {
      text += '\n'
    }
  }
  return text
}

function boundaryOffset(nodes: Text[], lengths: number[], container: Node, offset: number) {
  const index = nodes.indexOf(container as Text)
  if (index >= 0) return offsetOf(lengths, { node: index, offset })
  const point = container.ownerDocument?.createRange()
  if (!point) return 0
  point.setStart(container, offset)
  return nodes.reduce(
    (sum, node, i) => (point.comparePoint(node, 0) < 0 ? sum + (lengths[i] ?? 0) : sum),
    0,
  )
}

export function selectionSpan(layer: Element, range: Range): Span | null {
  if (range.collapsed || !range.intersectsNode(layer)) return null
  const nodes = textNodes(layer)
  const lengths = nodes.map((node) => node.length)
  const total = lengths.reduce((sum, length) => sum + length, 0)
  const start = layer.contains(range.startContainer)
    ? boundaryOffset(nodes, lengths, range.startContainer, range.startOffset)
    : 0
  const end = layer.contains(range.endContainer)
    ? boundaryOffset(nodes, lengths, range.endContainer, range.endOffset)
    : total
  return trimSpan(
    nodes.map((node) => node.data).join(''),
    Math.min(start, total),
    Math.min(end, total),
  )
}

export function rangeFor(layer: Element, start: number, end: number): Range | null {
  const nodes = textNodes(layer)
  const lengths = nodes.map((node) => node.length)
  const from = pointAt(lengths, start, 'start')
  const to = pointAt(lengths, end, 'end')
  const startNode = from && nodes[from.node]
  const endNode = to && nodes[to.node]
  if (!from || !to || !startNode || !endNode || start >= end) return null
  const range = layer.ownerDocument.createRange()
  range.setStart(startNode, from.offset)
  range.setEnd(endNode, to.offset)
  return range
}

export function spanRects(layer: Element, start: number, end: number): DOMRect[] {
  const range = rangeFor(layer, start, end)
  if (!range) return []
  return textNodes(layer)
    .filter((node) => range.intersectsNode(node))
    .flatMap((node) => {
      const part = layer.ownerDocument.createRange()
      part.selectNodeContents(node)
      if (node === range.startContainer) part.setStart(node, range.startOffset)
      if (node === range.endContainer) part.setEnd(node, range.endOffset)
      return part.collapsed ? [] : Array.from(part.getClientRects())
    })
    .filter((rect) => rect.width > 0 && rect.height > 0)
}
