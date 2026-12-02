import { useCallback, useEffect, useState } from 'react'
import type { ApiClient } from '../lib/api'
import type { Book } from '../lib/types'

type Status = 'loading' | 'ready' | 'error'

export function useLibrary(client: ApiClient) {
  const [books, setBooks] = useState<Book[]>([])
  const [status, setStatus] = useState<Status>('loading')

  const reload = useCallback(
    () =>
      client
        .listBooks()
        .then((next) => {
          setBooks(next)
          setStatus('ready')
        })
        .catch(() => setStatus('error')),
    [client],
  )

  useEffect(() => {
    void reload()
    const onFocus = () => document.visibilityState === 'visible' && void reload()
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [reload])

  const upsert = useCallback((book: Book) => {
    setBooks((current) =>
      current.some((b) => b.id === book.id)
        ? current.map((b) => (b.id === book.id ? book : b))
        : [book, ...current],
    )
  }, [])

  const remove = useCallback((id: string) => {
    setBooks((current) => current.filter((b) => b.id !== id))
  }, [])

  return { books, status, reload, upsert, remove }
}
