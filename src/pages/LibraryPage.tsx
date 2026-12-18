import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountMenu } from '../components/AccountMenu'
import { BookSheet } from '../components/BookSheet'
import { BookTile } from '../components/BookTile'
import { SearchPalette } from '../components/SearchPalette'
import { ShelfTabs } from '../components/ShelfTabs'
import { ContinueHero } from '../components/ContinueHero'
import { Icon } from '../components/Icon'
import { UploadTray, type UploadItem } from '../components/UploadTray'
import { ApiError } from '../lib/api'
import { renderCover } from '../lib/covers'
import { isBookFile, titleFromFilename } from '../lib/files'
import {
  BOOK_SORTS,
  booksOnShelf,
  continueReading,
  defaultShelf,
  shelfCounts,
  sortBooks,
  type BookSort,
  type Shelf,
} from '../lib/library'
import { pendingRequestCount, returnLoanFor } from '../lib/loans'
import type { Book, BookPatch, Loan } from '../lib/types'
import { useLibrary } from '../state/library'
import { useSession } from '../state/session'
import { useSettings } from '../state/settings'
import { useSocial } from '../state/social'
import { useToasts } from '../state/toasts'
import { press, spring } from '../styles/motion'

const EMPTY_SHELF: Record<Shelf, string> = {
  ALL: 'No books yet.',
  READING: 'Nothing in progress. Open a book to start reading.',
  PLANNED: 'Nothing planned. New uploads land here.',
  DONE: 'No finished books yet.',
}

const shortcutLabel =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

export function LibraryPage() {
  const { client, session, signOut } = useSession()
  const { notify } = useToasts()
  const navigate = useNavigate()
  const { books, status, upsert, remove, reload } = useLibrary(client)
  const social = useSocial(client)
  const pending = pendingRequestCount(social.friends, social.loans)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchButton = useRef<HTMLButtonElement>(null)
  const [editing, setEditing] = useState<Book | null>(null)
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const nextUpload = useRef(1)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      } else if (event.key === '/' && !typing) {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    searchButton.current?.focus()
  }, [])

  const openFromSearch = useCallback(
    (book: Book) => {
      setSearchOpen(false)
      void navigate(`/read/${book.id}`, { state: { book } })
    },
    [navigate],
  )
  const current = useMemo(() => continueReading(books), [books])
  const [chosenShelf, setShelf] = useState<Shelf | null>(null)
  const shelf = chosenShelf ?? defaultShelf(books)
  const counts = useMemo(() => shelfCounts(books), [books])
  const { librarySort, setLibrarySort } = useSettings()
  const shelved = useMemo(
    () => sortBooks(booksOnShelf(books, shelf), librarySort),
    [books, shelf, librarySort],
  )

  const patchUpload = useCallback((id: number, patch: Partial<UploadItem>) => {
    setUploads((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }, [])

  const dismissLater = useCallback((id: number, delay: number) => {
    setTimeout(() => setUploads((items) => items.filter((item) => item.id !== id)), delay)
  }, [])

  const uploadFile = useCallback(
    async (file: File) => {
      const id = nextUpload.current++
      setUploads((items) => [...items, { id, name: file.name, progress: 0, status: 'preparing' }])
      try {
        const cover = await renderCover(file)
        patchUpload(id, { status: 'uploading' })
        const result = await client.uploadBook(
          { file, cover, title: titleFromFilename(file.name) || undefined },
          (progress) => patchUpload(id, { progress }),
        )
        upsert(result.book)
        setShelf('ALL')
        patchUpload(id, { status: 'done', progress: 1 })
        if (result.duplicate) notify(`“${result.book.title}” is already in your library`)
        dismissLater(id, 1600)
      } catch (error) {
        patchUpload(id, {
          status: 'failed',
          error: error instanceof ApiError ? error.message : 'Upload failed',
        })
        dismissLater(id, 6000)
      }
    },
    [client, notify, patchUpload, upsert, dismissLater],
  )

  const addFiles = useCallback(
    (files: Iterable<File>) => {
      for (const file of files) {
        if (isBookFile(file)) void uploadFile(file)
        else notify(`${file.name} isn't a PDF or EPUB`, 'error')
      }
    },
    [notify, uploadFile],
  )

  useEffect(() => {
    let depth = 0
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth++
      setDragging(true)
    }
    const onLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const onOver = (event: DragEvent) => hasFiles(event) && event.preventDefault()
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth = 0
      setDragging(false)
      addFiles(Array.from(event.dataTransfer?.files ?? []))
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [addFiles])

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []))
    event.target.value = ''
  }

  async function save(book: Book, patch: BookPatch) {
    try {
      const updated = await client.updateBook(book.id, patch)
      upsert(updated)
      setEditing((current) => (current?.id === updated.id ? updated : current))
      if (patch.status === 'DONE') notify(`Finished “${updated.title}”`)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Could not save changes', 'error')
    }
  }

  async function destroy(book: Book) {
    try {
      await client.deleteBook(book.id)
      remove(book.id)
      setEditing(null)
      notify(`Deleted “${book.title}”`)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Could not delete the book', 'error')
    }
  }

  async function giveBack(loan: Loan) {
    try {
      await client.endLoan(loan.id)
      setEditing(null)
      notify(
        loan.book ? `Returned “${loan.book.title}”` : `Returned ${loan.owner.username}'s library`,
      )
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Could not return the book', 'error')
    } finally {
      await Promise.all([reload(), social.reload()])
    }
  }

  async function handleSignOut() {
    await client.logout().catch(() => undefined)
    signOut()
    navigate('/connect', { replace: true })
  }

  return (
    <div className="library">
      <header className="topbar">
        <h1 className="topbar__brand">dread</h1>
        <motion.button
          ref={searchButton}
          type="button"
          className="search-trigger"
          aria-label="Search books"
          aria-keyshortcuts="Meta+K Control+K /"
          onClick={() => setSearchOpen(true)}
          whileTap={press}
          transition={spring}
        >
          <Icon name="search" size={18} />
          <span className="search-trigger__label">Search</span>
          <kbd className="search-trigger__kbd">{shortcutLabel}</kbd>
        </motion.button>
        <motion.button
          type="button"
          className="button button--primary topbar__add"
          onClick={() => picker.current?.click()}
          whileTap={press}
          transition={spring}
        >
          <Icon name="plus" size={18} />
          <span>Add</span>
        </motion.button>
        <input
          ref={picker}
          type="file"
          aria-label="Add books"
          accept=".pdf,.epub,application/pdf,application/epub+zip"
          multiple
          hidden
          onChange={onPick}
        />
        <motion.div whileTap={press} transition={spring}>
          <Link
            to="/friends"
            className="icon-button badge-host"
            aria-label={pending > 0 ? `Friends, ${pending} pending` : 'Friends'}
            title="Friends"
          >
            <Icon name="users" />
            {pending > 0 && <span className="badge">{pending}</span>}
          </Link>
        </motion.div>
        <motion.div whileTap={press} transition={spring}>
          <Link to="/quotes" className="icon-button" aria-label="Quotes" title="Quotes">
            <Icon name="quote" />
          </Link>
        </motion.div>
        <motion.div whileTap={press} transition={spring}>
          <Link to="/stats" className="icon-button" aria-label="Statistics" title="Statistics">
            <Icon name="chart" />
          </Link>
        </motion.div>
        {session && <AccountMenu username={session.user.username} onSignOut={handleSignOut} />}
      </header>

      <main className="library__main">
        {status === 'error' && books.length === 0 && (
          <div className="empty">
            <h2 className="empty__title">Can't reach your server</h2>
            <p>Your books will show up as soon as the connection is back.</p>
            <button type="button" className="button" onClick={() => void reload()}>
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && books.length === 0 && (
          <motion.div
            className="empty"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
          >
            <h2 className="empty__title">Your library is empty</h2>
            <p>Drop PDFs or EPUBs anywhere on this page, or pick them from your computer.</p>
            <motion.button
              type="button"
              className="button button--primary"
              onClick={() => picker.current?.click()}
              whileTap={press}
            >
              Choose files
            </motion.button>
          </motion.div>
        )}

        {current && <ContinueHero book={current} />}

        {books.length > 0 && (
          <section className="shelf">
            <div className="shelf__bar">
              <ShelfTabs value={shelf} counts={counts} onChange={setShelf} />
              <label className="shelf__sort">
                <Icon name="sort" size={16} />
                <select
                  aria-label="Sort"
                  value={librarySort}
                  onChange={(event) => setLibrarySort(event.target.value as BookSort)}
                >
                  {BOOK_SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <ul className="shelf__grid" aria-label="Books">
              <AnimatePresence mode="popLayout">
                {shelved.map((book, index) => (
                  <BookTile key={book.id} book={book} index={index} onOptions={setEditing} />
                ))}
              </AnimatePresence>
            </ul>
            {shelved.length === 0 && (
              <motion.p
                className="shelf__none"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring}
              >
                {EMPTY_SHELF[shelf]}
              </motion.p>
            )}
          </section>
        )}
      </main>

      <SearchPalette
        open={searchOpen}
        books={books}
        onClose={closeSearch}
        onOpenBook={openFromSearch}
      />

      <AnimatePresence>
        {dragging && (
          <motion.div
            className="dropzone"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <motion.div
              className="dropzone__card"
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              transition={spring}
            >
              <Icon name="upload" size={32} />
              <p>Drop to add to your library</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <UploadTray items={uploads} />
      <BookSheet
        book={editing}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={destroy}
        returnLoan={editing ? returnLoanFor(editing, social.loans) : null}
        onReturn={giveBack}
      />
    </div>
  )
}
