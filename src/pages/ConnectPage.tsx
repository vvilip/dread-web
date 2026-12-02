import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiClient, ApiError } from '../lib/api'
import { normalizeServerUrl } from '../lib/session'
import type { ServerInfo } from '../lib/types'
import { useSession } from '../state/session'
import { press, quick, spring } from '../styles/motion'

type Mode = 'signin' | 'register'
type Probe = { state: 'checking' } | { state: 'ok'; info: ServerInfo } | { state: 'down' }

const LAST_SERVER_KEY = 'dread.lastServer'
const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/

function readLastServer(): string {
  try {
    return localStorage.getItem(LAST_SERVER_KEY) ?? ''
  } catch {
    return ''
  }
}

function validate(mode: Mode, username: string, password: string): string | null {
  if (mode === 'signin') return null
  if (!USERNAME.test(username))
    return 'Usernames are 3–32 letters, digits, dots, dashes or underscores.'
  if (password.length < 8) return 'Passwords need at least 8 characters.'
  return null
}

export function ConnectPage() {
  const { signIn } = useSession()
  const navigate = useNavigate()
  const [serverInput, setServerInput] = useState(readLastServer)
  const [serverUrl, setServerUrl] = useState(() => normalizeServerUrl(readLastServer()))
  const [probe, setProbe] = useState<Probe>({ state: 'checking' })
  const [mode, setMode] = useState<Mode>('signin')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    new ApiClient({ baseUrl: serverUrl })
      .info()
      .then((info) => !cancelled && setProbe({ state: 'ok', info }))
      .catch(() => !cancelled && setProbe({ state: 'down' }))
    return () => {
      cancelled = true
    }
  }, [serverUrl])

  const registrationOpen = probe.state === 'ok' && probe.info.registrationOpen
  const effectiveMode: Mode = registrationOpen ? mode : 'signin'
  const needsCode = probe.state === 'ok' && probe.info.registrationRequiresCode === true

  async function submit(event: FormEvent) {
    event.preventDefault()
    const problem = validate(effectiveMode, username, password)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const client = new ApiClient({ baseUrl: serverUrl })
      const auth =
        effectiveMode === 'register'
          ? await client.register(username, password, needsCode ? inviteCode.trim() : undefined)
          : await client.login(username, password)
      localStorage.setItem(LAST_SERVER_KEY, serverInput.trim())
      signIn({ serverUrl, token: auth.token, user: auth.user })
      navigate('/', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.status === 401
            ? caught.message || 'Wrong username or password.'
            : caught.message
          : 'No dread server answered. Check the server address.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="connect">
      <motion.section
        className="connect__panel"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring}
      >
        <h1 className="connect__brand">dread</h1>
        <p className="connect__lede">Your books, your server, the same page on every device.</p>

        <form className="connect__form" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field__label">Server address</span>
            <input
              className="field__input"
              value={serverInput}
              placeholder={window.location.host || 'This server'}
              onChange={(e) => setServerInput(e.target.value)}
              onBlur={() => {
                const next = normalizeServerUrl(serverInput)
                if (next === serverUrl) return
                setProbe({ state: 'checking' })
                setServerUrl(next)
              }}
              autoComplete="url"
              inputMode="url"
              spellCheck={false}
            />
            <ServerStatus probe={probe} />
          </label>

          <label className="field">
            <span className="field__label">Username</span>
            <input
              className="field__input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </label>

          <label className="field">
            <span className="field__label">Password</span>
            <input
              className="field__input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={effectiveMode === 'register' ? 'new-password' : 'current-password'}
              required
            />
          </label>

          {effectiveMode === 'register' && needsCode && (
            <label className="field">
              <span className="field__label">Invite code</span>
              <input
                className="field__input"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                required
              />
            </label>
          )}

          {probe.state === 'ok' && !registrationOpen && (
            <p className="connect__note">
              New accounts are closed on this server. Sign in with an existing account or ask the
              server owner.
            </p>
          )}

          <AnimatePresence>
            {error && (
              <motion.p
                className="connect__error"
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={quick}
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <motion.button
            className="button button--primary connect__submit"
            type="submit"
            disabled={busy}
            whileTap={press}
            transition={spring}
          >
            {effectiveMode === 'register' ? 'Create account' : 'Sign in'}
          </motion.button>

          {registrationOpen && (
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setMode(effectiveMode === 'register' ? 'signin' : 'register')
                setError(null)
              }}
            >
              {effectiveMode === 'register' ? 'I already have an account' : 'Create an account'}
            </button>
          )}
        </form>
      </motion.section>
    </main>
  )
}

function ServerStatus({ probe }: { probe: Probe }) {
  if (probe.state === 'checking')
    return <span className="field__hint">Looking for the server…</span>
  if (probe.state === 'down')
    return (
      <span className="field__hint field__hint--warn">
        No dread server answered at this address.
      </span>
    )
  return (
    <span className="field__hint field__hint--ok">Connected to dread {probe.info.version}</span>
  )
}
