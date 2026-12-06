import { describe, expect, it } from 'vitest'
import { aQuote } from '../test/fixtures'
import { filterQuotes, quoteBooks, quoteClipboardText, quoteLink } from './quotes'

const dune = aQuote({ id: 'q1', text: 'Fear is the mind-killer.', note: 'fridge' })
const duneAgain = aQuote({ id: 'q2', text: 'The spice must flow.', note: null })
const gone = aQuote({
  id: 'q3',
  bookId: null,
  bookTitle: 'Hyperion',
  bookAuthor: null,
  text: 'Fear the Shrike.',
  readable: false,
})

describe('quotes', () => {
  it('lists the books quotes belong to, deleted books included', () => {
    expect(quoteBooks([dune, gone, duneAgain])).toEqual([
      { key: 'b1', title: 'Dune', author: 'Frank Herbert', count: 2 },
      { key: 'title:Hyperion', title: 'Hyperion', author: null, count: 1 },
    ])
  })

  it('filters by book and by text in quote, note, title and author', () => {
    const all = [dune, duneAgain, gone]
    expect(filterQuotes(all, { book: 'b1', query: '' })).toEqual([dune, duneAgain])
    expect(filterQuotes(all, { book: 'title:Hyperion', query: '' })).toEqual([gone])
    expect(filterQuotes(all, { book: null, query: ' fear ' })).toEqual([dune, gone])
    expect(filterQuotes(all, { book: null, query: 'FRIDGE' })).toEqual([dune])
    expect(filterQuotes(all, { book: null, query: 'herbert' })).toEqual([dune, duneAgain])
    expect(filterQuotes(all, { book: 'b1', query: 'shrike' })).toEqual([])
  })

  it('copies the quote with its source', () => {
    expect(quoteClipboardText(dune)).toBe('“Fear is the mind-killer.”\n— Dune, Frank Herbert')
    expect(quoteClipboardText(gone)).toBe('“Fear the Shrike.”\n— Hyperion')
  })

  it('links into the book only while it is readable', () => {
    expect(quoteLink(dune)).toBe('/read/b1?quote=q1')
    expect(quoteLink(gone)).toBeNull()
    expect(quoteLink({ ...dune, readable: false })).toBeNull()
  })
})
