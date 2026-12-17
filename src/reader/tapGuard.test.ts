import { describe, expect, it } from 'vitest'
import { isTypingTarget, selectedTextAt, shouldIgnoreTap } from './tapGuard'

describe('shouldIgnoreTap', () => {
  it('lets a plain click through', () => {
    expect(shouldIgnoreTap({ selectedText: '', moved: 2 })).toBe(false)
  })

  it('ignores the click that ends a text selection', () => {
    expect(shouldIgnoreTap({ selectedText: 'some words', moved: 0 })).toBe(true)
  })

  it('ignores clicks after the pointer travelled', () => {
    expect(shouldIgnoreTap({ selectedText: '', moved: 12 })).toBe(true)
  })

  it('treats whitespace-only selections as none', () => {
    expect(shouldIgnoreTap({ selectedText: '  \n', moved: 0 })).toBe(false)
  })
})

describe('isTypingTarget', () => {
  it('recognises form fields and editable content', () => {
    const input = document.createElement('input')
    const area = document.createElement('textarea')
    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    expect(isTypingTarget(input)).toBe(true)
    expect(isTypingTarget(area)).toBe(true)
    expect(isTypingTarget(editable)).toBe(true)
    expect(isTypingTarget(document.createElement('div'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})

describe('selectedTextAt', () => {
  it('reads the selection of the book frame the click came from', () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const doc = frame.contentDocument!
    const paragraph = doc.createElement('p')
    paragraph.textContent = 'marked words'
    doc.body.append(paragraph)
    const range = doc.createRange()
    range.selectNodeContents(paragraph)
    doc.getSelection()!.addRange(range)

    expect(selectedTextAt(paragraph)).toBe('marked words')
    frame.remove()
  })

  it('finds no selection without a target', () => {
    expect(selectedTextAt(null)).toBe('')
  })
})
