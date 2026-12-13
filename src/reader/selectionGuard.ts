const isFirefox = () => /firefox/i.test(navigator.userAgent)

export interface SelectionGuard {
  refresh: () => void
  dispose: () => void
}

// Port of pdf.js TextLayerBuilder's selection listener: without it, a pointer
// resting between two lines hits the layer itself and the selection jumps to the end of the page.
export function createSelectionGuard(layer: HTMLElement): SelectionGuard {
  const end = document.createElement('div')
  end.className = 'endOfContent'
  let previous: Range | null = null

  const reset = () => {
    layer.append(end)
    end.style.width = ''
    end.style.height = ''
    layer.classList.remove('selecting')
    previous = null
  }

  const onPointerDown = () => layer.classList.add('selecting')
  const onPointerUp = () => {
    if (!layer.contains(document.getSelection()?.anchorNode ?? null)) reset()
    else layer.classList.remove('selecting')
  }

  const onSelectionChange = () => {
    const selection = document.getSelection()
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      reset()
      return
    }
    const range = selection.getRangeAt(0)
    if (!range.intersectsNode(layer)) {
      reset()
      return
    }
    layer.classList.add('selecting')
    if (isFirefox()) return
    const movesStart =
      previous !== null &&
      (range.compareBoundaryPoints(Range.END_TO_END, previous) === 0 ||
        range.compareBoundaryPoints(Range.START_TO_END, previous) === 0)
    let anchor: Node | null = movesStart ? range.startContainer : range.endContainer
    if (anchor.nodeType === Node.TEXT_NODE) anchor = anchor.parentNode
    if (!movesStart && range.endOffset === 0) anchor = previousTextElement(anchor, layer)
    previous = range.cloneRange()
    const parent = anchor?.parentElement
    if (!anchor || !parent || !layer.contains(anchor) || anchor === layer || anchor === end) return
    end.style.width = layer.style.width
    end.style.height = layer.style.height
    parent.insertBefore(end, movesStart ? anchor : anchor.nextSibling)
  }

  layer.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('pointerup', onPointerUp)
  document.addEventListener('selectionchange', onSelectionChange)

  return {
    refresh: () => layer.append(end),
    dispose: () => {
      layer.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('selectionchange', onSelectionChange)
      end.remove()
    },
  }
}

function previousTextElement(start: Node | null, layer: HTMLElement): Node | null {
  let node = start
  do {
    while (node && node !== layer && !node.previousSibling) node = node.parentNode
    if (!node || node === layer) return null
    node = node.previousSibling
  } while (node && !node.childNodes.length)
  return node
}
