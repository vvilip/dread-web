import { beforeEach, describe, expect, it } from 'vitest'
import { layerText, rangeFor, selectionSpan, spanText } from './pdfTextRange'

let layer: HTMLElement

beforeEach(() => {
  document.body.innerHTML = `
    <div id="before">outside</div>
    <div class="textLayer"><span>Fear is </span><span>the mind</span><br><span class="markedContent"><span>-killer.</span></span><div class="endOfContent">hidden</div></div>
    <div id="after">after</div>`
  layer = document.querySelector('.textLayer') as HTMLElement
})

function text(selector: string, index = 0): Text {
  return document.querySelectorAll(selector)[index]?.firstChild as Text
}

function rangeBetween(start: [Node, number], end: [Node, number]): Range {
  const range = document.createRange()
  range.setStart(...start)
  range.setEnd(...end)
  return range
}

describe('pdf text layer ranges', () => {
  it('reads the layer text from its text nodes, ignoring the end-of-content helper', () => {
    expect(layerText(layer)).toBe('Fear is the mind-killer.')
  })

  it('measures a selection inside the layer as character offsets', () => {
    const range = rangeBetween([text('.textLayer span', 0), 5], [text('.textLayer span', 1), 3])
    expect(selectionSpan(layer, range)).toEqual({ start: 5, end: 11 })
  })

  it('handles element boundaries and trims whitespace', () => {
    const spans = layer.querySelectorAll(':scope > span')
    const range = rangeBetween([layer, 0], [spans[1] as Node, 1])
    expect(selectionSpan(layer, range)).toEqual({ start: 0, end: 16 })
    const trailing = rangeBetween([text('.textLayer span', 0), 0], [text('.textLayer span', 0), 8])
    expect(selectionSpan(layer, trailing)).toEqual({ start: 0, end: 7 })
  })

  it('clamps a selection that leaves the layer to the end of the page', () => {
    const range = rangeBetween([text('.textLayer span', 1), 4], [text('#after'), 2])
    expect(selectionSpan(layer, range)).toEqual({ start: 12, end: 24 })
  })

  it('starts at the top of the page when the selection began above it', () => {
    const range = rangeBetween([text('#before'), 2], [text('.textLayer span', 0), 4])
    expect(selectionSpan(layer, range)).toEqual({ start: 0, end: 4 })
  })

  it('ignores selections that do not touch the layer or are blank', () => {
    expect(selectionSpan(layer, rangeBetween([text('#before'), 0], [text('#before'), 3]))).toBe(
      null,
    )
    const blank = rangeBetween([text('.textLayer span', 0), 4], [text('.textLayer span', 0), 5])
    expect(selectionSpan(layer, blank)).toBeNull()
  })

  it('keeps line breaks between text layer lines when reading a span', () => {
    expect(spanText(layer, 5, 24)).toBe('is the mind\n-killer.')
    expect(spanText(layer, 16, 24)).toBe('-killer.')
    expect(spanText(layer, 0, 7)).toBe('Fear is')
  })

  it('rebuilds a DOM range from offsets', () => {
    expect(rangeFor(layer, 5, 16)?.toString()).toBe('is the mind')
    expect(rangeFor(layer, 8, 24)?.toString()).toBe('the mind-killer.')
    expect(rangeFor(layer, 0, 99)).toBeNull()
  })
})
