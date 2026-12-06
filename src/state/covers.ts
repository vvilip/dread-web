import { useEffect, useState } from 'react'
import type { ApiClient } from '../lib/api'
import type { CoverBook } from '../lib/types'

const cache = new Map<string, Promise<string | null>>()

function cacheKey(book: CoverBook) {
  return `${book.id}:${book.updatedAt ?? ''}`
}

export function useCoverUrl(client: ApiClient, book: CoverBook): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!book.hasCover) return
    let active = true
    const key = cacheKey(book)
    let pending = cache.get(key)
    if (!pending) {
      pending = client
        .fetchCover(book.id)
        .then((blob) => (blob ? URL.createObjectURL(blob) : null))
        .catch(() => null)
      cache.set(key, pending)
    }
    void pending.then((value) => active && setUrl(value))
    return () => {
      active = false
    }
  }, [client, book])

  return book.hasCover ? url : null
}
