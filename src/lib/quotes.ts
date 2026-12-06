import type { Quote } from './types'

export interface QuoteBook {
  key: string
  title: string
  author: string | null
  count: number
}

export function quoteBookKey(quote: Quote): string {
  return quote.bookId ?? `title:${quote.bookTitle}`
}

export function quoteBooks(quotes: Quote[]): QuoteBook[] {
  const books = new Map<string, QuoteBook>()
  for (const quote of quotes) {
    const key = quoteBookKey(quote)
    const known = books.get(key)
    if (known) known.count += 1
    else books.set(key, { key, title: quote.bookTitle, author: quote.bookAuthor, count: 1 })
  }
  return [...books.values()]
}

export function filterQuotes(
  quotes: Quote[],
  { book, query }: { book: string | null; query: string },
): Quote[] {
  const needle = query.trim().toLocaleLowerCase()
  return quotes.filter(
    (quote) =>
      (!book || quoteBookKey(quote) === book) &&
      (!needle ||
        [quote.text, quote.note, quote.bookTitle, quote.bookAuthor].some((field) =>
          field?.toLocaleLowerCase().includes(needle),
        )),
  )
}

export function quoteClipboardText(quote: Quote): string {
  const source = [quote.bookTitle, quote.bookAuthor].filter(Boolean).join(', ')
  return `“${quote.text}”\n— ${source}`
}

export function quoteLink(quote: Quote): string | null {
  if (!quote.readable || !quote.bookId) return null
  return `/read/${quote.bookId}?${new URLSearchParams({ quote: quote.id }).toString()}`
}
