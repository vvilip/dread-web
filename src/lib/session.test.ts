import { describe, expect, it } from 'vitest'
import { clearSession, loadSession, normalizeServerUrl, saveSession } from './session'

describe('normalizeServerUrl', () => {
  it('keeps empty for same origin', () => {
    expect(normalizeServerUrl('  ')).toBe('')
  })

  it('adds https when no scheme is given', () => {
    expect(normalizeServerUrl('books.example.org')).toBe('https://books.example.org')
  })

  it('keeps http for explicit http and strips trailing slashes and /api', () => {
    expect(normalizeServerUrl('http://nas.local:8080/api/')).toBe('http://nas.local:8080')
  })

  it('uses http for localhost without scheme', () => {
    expect(normalizeServerUrl('localhost:8080')).toBe('http://localhost:8080')
  })
})

describe('session storage', () => {
  it('round-trips a session', () => {
    const session = { serverUrl: 'https://x', token: 't', user: { id: '1', username: 'phil' } }
    saveSession(session)
    expect(loadSession()).toEqual(session)
  })

  it('returns null on missing or corrupt data', () => {
    expect(loadSession()).toBeNull()
    localStorage.setItem('dread.session', '{nope')
    expect(loadSession()).toBeNull()
  })

  it('clears the session', () => {
    saveSession({ serverUrl: '', token: 't', user: { id: '1', username: 'p' } })
    clearSession()
    expect(loadSession()).toBeNull()
  })
})
