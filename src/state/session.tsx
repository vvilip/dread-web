import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { ApiClient } from '../lib/api'
import { clearSession, loadSession, saveSession, type Session } from '../lib/session'

interface SessionValue {
  session: Session | null
  client: ApiClient
  signIn: (session: Session) => void
  signOut: () => void
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadSession())

  const signIn = useCallback((next: Session) => {
    saveSession(next)
    setSession(next)
  }, [])

  const signOut = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: session?.serverUrl ?? '',
        token: session?.token,
        onUnauthorized: signOut,
      }),
    [session, signOut],
  )

  const value = useMemo(
    () => ({ session, client, signIn, signOut }),
    [session, client, signIn, signOut],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}
