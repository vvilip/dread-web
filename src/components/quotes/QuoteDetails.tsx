import { useState, type ReactNode } from 'react'
import type { Quote } from '../../lib/types'
import { ConfirmAction } from '../ConfirmAction'
import { NoteForm } from './NoteForm'
import { useQuoteActions } from './useQuoteActions'

interface Props {
  quote: Quote
  meta?: ReactNode
  open?: ReactNode
  onChange: (quote: Quote) => void
  onDelete: (id: string) => void
}

export function QuoteDetails({ quote, meta, open, onChange, onDelete }: Props) {
  const [editing, setEditing] = useState(false)
  const { copy, saveNote, remove } = useQuoteActions(onChange, onDelete)

  return (
    <>
      <blockquote className="quote__text">{quote.text}</blockquote>
      {meta}
      {editing ? (
        <NoteForm
          note={quote.note}
          onCancel={() => setEditing(false)}
          onSave={async (note) => {
            if (await saveNote(quote, note)) setEditing(false)
          }}
        />
      ) : (
        quote.note && <p className="quote__note">{quote.note}</p>
      )}
      <div className="quote__actions">
        {open}
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void copy(quote)}
        >
          Copy
        </button>
        {!editing && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => setEditing(true)}
          >
            {quote.note ? 'Edit note' : 'Add note'}
          </button>
        )}
        <ConfirmAction
          label="Delete"
          confirmLabel="Yes, delete"
          message="This quote will be gone for good."
          className="button button--ghost-danger button--small"
          onConfirm={() => remove(quote)}
        />
      </div>
    </>
  )
}
