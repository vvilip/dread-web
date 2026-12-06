import { useCallback } from 'react'
import { ApiError } from '../../lib/api'
import { quoteClipboardText } from '../../lib/quotes'
import type { Quote } from '../../lib/types'
import { useSession } from '../../state/session'
import { useToasts } from '../../state/toasts'

function failure(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

export function useQuoteActions(onChange: (quote: Quote) => void, onDelete: (id: string) => void) {
  const { client } = useSession()
  const { notify } = useToasts()

  const copy = useCallback(
    async (quote: Quote) => {
      try {
        await navigator.clipboard.writeText(quoteClipboardText(quote))
        notify('Quote copied')
      } catch {
        notify('Could not copy the quote', 'error')
      }
    },
    [notify],
  )

  const saveNote = useCallback(
    async (quote: Quote, note: string) => {
      try {
        onChange(await client.updateQuoteNote(quote.id, note))
        return true
      } catch (error) {
        notify(failure(error, 'Could not save the note'), 'error')
        return false
      }
    },
    [client, notify, onChange],
  )

  const remove = useCallback(
    async (quote: Quote) => {
      try {
        await client.deleteQuote(quote.id)
        onDelete(quote.id)
        notify('Quote deleted')
      } catch (error) {
        notify(failure(error, 'Could not delete the quote'), 'error')
      }
    },
    [client, notify, onDelete],
  )

  return { copy, saveNote, remove }
}
