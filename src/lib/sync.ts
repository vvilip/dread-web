import { ApiError, type ProgressWriteResult } from './api'
import type { Progress } from './types'

export type SendResult = ProgressWriteResult

export interface SyncStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface ProgressSyncOptions {
  send: (bookId: string, progress: Progress) => Promise<SendResult>
  storage: SyncStorage
  debounceMs?: number
  onConflict?: (bookId: string, progress: Progress) => void
  storageKey?: string
}

type Queue = Record<string, Progress>

function isRetryable(error: unknown): boolean {
  if (error instanceof ApiError)
    return error.status >= 500 || error.status === 408 || error.status === 429
  return true
}

export class ProgressSync {
  private readonly options: Required<Omit<ProgressSyncOptions, 'onConflict'>>
  private conflictHandler: ProgressSyncOptions['onConflict']
  private timer: ReturnType<typeof setTimeout> | null = null
  private flushing: Promise<void> | null = null

  constructor(options: ProgressSyncOptions) {
    const { onConflict, ...rest } = options
    this.options = { debounceMs: 1500, storageKey: 'dread.progressQueue', ...rest }
    this.conflictHandler = onConflict
  }

  setConflictHandler(handler: ProgressSyncOptions['onConflict']): void {
    this.conflictHandler = handler
  }

  pending(): Queue {
    try {
      const raw = this.options.storage.getItem(this.options.storageKey)
      return raw ? (JSON.parse(raw) as Queue) : {}
    } catch {
      return {}
    }
  }

  report(bookId: string, progress: Progress): void {
    const queue = this.pending()
    const jumped = progress.jumped === true || queue[bookId]?.jumped === true
    this.write({ ...queue, [bookId]: jumped ? { ...progress, jumped: true } : progress })
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      void this.flush()
    }, this.options.debounceMs)
  }

  flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.flushing ??= this.drain().finally(() => {
      this.flushing = null
    })
    return this.flushing
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private async drain(): Promise<void> {
    for (const [bookId, progress] of Object.entries(this.pending())) {
      try {
        const result = await this.options.send(bookId, progress)
        this.removeIfUnchanged(bookId, progress)
        if (result.kind === 'conflict') this.conflictHandler?.(bookId, result.progress)
      } catch (error) {
        if (isRetryable(error)) return
        this.removeIfUnchanged(bookId, progress)
      }
    }
  }

  private removeIfUnchanged(bookId: string, sent: Progress): void {
    const queue = this.pending()
    const current = queue[bookId]
    if (current && current.updatedAt === sent.updatedAt && current.locator === sent.locator) {
      delete queue[bookId]
      this.write(queue)
    }
  }

  private write(queue: Queue): void {
    this.options.storage.setItem(this.options.storageKey, JSON.stringify(queue))
  }
}
