import { motion } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { useSession } from '../../state/session'
import { press, spring } from '../../styles/motion'

const ADD_ERRORS: Record<number, string> = {
  400: "You can't add yourself",
  404: 'No user with that name',
  409: 'You are already friends or a request is pending',
}

type Feedback = { tone: 'ok' | 'warn'; message: string } | null

function failureMessage(error: unknown): string {
  if (error instanceof ApiError) return ADD_ERRORS[error.status] ?? error.message
  return 'Could not send the request'
}

export function AddFriendForm({ onAdded }: { onAdded: () => Promise<void> }) {
  const { client } = useSession()
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const name = username.trim()
    if (!name) return
    setBusy(true)
    try {
      const result = await client.addFriend(name)
      setFeedback({
        tone: 'ok',
        message:
          result.kind === 'friends'
            ? `You and ${result.friend.username} are now friends`
            : `Request sent to ${result.request.user.username}`,
      })
      setUsername('')
      await onAdded()
    } catch (error) {
      setFeedback({ tone: 'warn', message: failureMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stats-card add-friend" onSubmit={submit}>
      <div className="stats-card__head">
        <h2>Add friend</h2>
      </div>
      <div className="add-friend__row">
        <label className="field add-friend__field">
          <span className="field__label">Username</span>
          <input
            className="field__input"
            value={username}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={32}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <motion.button
          type="submit"
          className="button button--primary"
          whileTap={press}
          transition={spring}
          disabled={busy || !username.trim()}
        >
          Send request
        </motion.button>
      </div>
      {feedback && (
        <p
          className={`field__hint field__hint--${feedback.tone}`}
          role={feedback.tone === 'warn' ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}
    </form>
  )
}
