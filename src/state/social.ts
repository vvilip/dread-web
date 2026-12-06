import { useCallback, useEffect, useState } from 'react'
import type { ApiClient } from '../lib/api'
import type { Friends, Loans } from '../lib/types'

type Status = 'loading' | 'ready' | 'error'

export function useSocial(client: ApiClient) {
  const [friends, setFriends] = useState<Friends | null>(null)
  const [loans, setLoans] = useState<Loans | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  const reload = useCallback(
    () =>
      Promise.all([client.listFriends(), client.listLoans()])
        .then(([nextFriends, nextLoans]) => {
          setFriends(nextFriends)
          setLoans(nextLoans)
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

  return { friends, loans, status, reload }
}
