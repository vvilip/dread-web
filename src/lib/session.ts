import type { User } from './types'

const KEY = 'dread.session'

export interface Session {
  serverUrl: string
  token: string
  user: User
}

export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `${/^(localhost|127\.|\[::1\])/i.test(trimmed) ? 'http' : 'https'}://${trimmed}`
  return withScheme.replace(/\/+$/, '').replace(/\/api$/, '')
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Session>
    if (typeof parsed.token !== 'string' || !parsed.user) return null
    return { serverUrl: parsed.serverUrl ?? '', token: parsed.token, user: parsed.user }
  } catch {
    return null
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(KEY)
}
