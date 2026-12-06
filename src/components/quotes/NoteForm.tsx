import { useId, useState, type FormEvent } from 'react'

interface Props {
  note: string | null
  onSave: (note: string) => Promise<void>
  onCancel: () => void
}

export function NoteForm({ note, onSave, onCancel }: Props) {
  const id = useId()
  const [value, setValue] = useState(note ?? '')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await onSave(value.trim())
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="note-form" onSubmit={(event) => void submit(event)}>
      <label className="field__label" htmlFor={id}>
        Note
      </label>
      <textarea
        id={id}
        className="field__input note-form__input"
        value={value}
        maxLength={1000}
        rows={3}
        autoFocus
        onChange={(event) => setValue(event.target.value)}
      />
      <div className="note-form__actions">
        <button type="button" className="link-button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button button--primary button--small" disabled={busy}>
          Save note
        </button>
      </div>
    </form>
  )
}
