import { useEffect, useMemo } from 'react'
import type { ApiClient } from '../lib/api'
import { ProgressSync } from '../lib/sync'
import type { Progress } from '../lib/types'

export function useProgressSync(
  client: ApiClient,
  onConflict: (bookId: string, progress: Progress) => void,
): ProgressSync {
  const sync = useMemo(
    () =>
      new ProgressSync({
        send: (bookId, progress) => client.putProgress(bookId, progress),
        storage: localStorage,
      }),
    [client],
  )

  useEffect(() => {
    sync.setConflictHandler(onConflict)
  }, [sync, onConflict])

  useEffect(() => {
    const flush = () => void sync.flush()
    const onVisibility = () => document.visibilityState === 'hidden' && flush()
    flush()
    window.addEventListener('online', flush)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('online', flush)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
      sync.dispose()
    }
  }, [sync])

  return sync
}
