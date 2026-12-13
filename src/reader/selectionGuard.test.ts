import { afterEach, describe, expect, it } from 'vitest'
import { createSelectionGuard } from './selectionGuard'

function textLayer() {
  const layer = document.createElement('div')
  layer.className = 'textLayer'
  for (const line of ['first line', 'second line', 'third line']) {
    const span = document.createElement('span')
    span.textContent = line
    layer.append(span)
  }
  document.body.append(layer)
  return layer
}

function select(from: Node, fromOffset: number, to: Node, toOffset: number) {
  const range = document.createRange()
  range.setStart(from, fromOffset)
  range.setEnd(to, toOffset)
  const selection = document.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
}

const end = (layer: HTMLElement) => layer.querySelector('.endOfContent')

const line = (layer: HTMLElement, index: number) => layer.querySelectorAll('span')[index]!

describe('createSelectionGuard', () => {
  afterEach(() => {
    document.getSelection()?.removeAllRanges()
    document.body.replaceChildren()
  })

  it('adds an end-of-content block after the text', () => {
    const layer = textLayer()
    createSelectionGuard(layer).refresh()
    expect(layer.lastElementChild).toBe(end(layer))
  })

  it('marks the layer as selecting while the pointer is down', () => {
    const layer = textLayer()
    const guard = createSelectionGuard(layer)
    guard.refresh()
    layer.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(layer).toHaveClass('selecting')
    document.dispatchEvent(new Event('pointerup'))
    expect(layer).not.toHaveClass('selecting')
    guard.dispose()
  })

  it('keeps the end block right behind the selection so gaps between lines do not select the page', () => {
    const layer = textLayer()
    const guard = createSelectionGuard(layer)
    guard.refresh()
    const [first, second] = [line(layer, 0), line(layer, 1)]
    select(first.firstChild!, 2, second.firstChild!, 3)
    expect(second.nextElementSibling).toBe(end(layer))
    expect(layer).toHaveClass('selecting')
    guard.dispose()
  })

  it('puts the end block back once the selection is gone', () => {
    const layer = textLayer()
    const guard = createSelectionGuard(layer)
    guard.refresh()
    const first = line(layer, 0)
    select(first.firstChild!, 0, first.firstChild!, 4)
    document.getSelection()!.removeAllRanges()
    document.dispatchEvent(new Event('selectionchange'))
    expect(layer.lastElementChild).toBe(end(layer))
    expect(layer).not.toHaveClass('selecting')
    guard.dispose()
  })

  it('stops listening once disposed', () => {
    const layer = textLayer()
    const guard = createSelectionGuard(layer)
    guard.refresh()
    guard.dispose()
    layer.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(layer).not.toHaveClass('selecting')
  })
})
