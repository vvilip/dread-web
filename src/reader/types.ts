import type { Quote } from '../lib/types'
import type { ThemePreference } from '../state/settings'
import type { Box } from './placement'

export interface ReaderLocation {
  locator: string
  percentage: number
  page?: number
  totalPages?: number
}

export interface JumpTarget {
  locator?: string
  percentage?: number
  seq: number
}

export interface ReaderViewProps {
  data: ArrayBuffer
  initialLocator: string | null
  initialPercentage: number
  jump: JumpTarget | null
  theme: ThemePreference
  fontScale: number
  onLocation: (location: ReaderLocation) => void
  onReady: () => void
  onTapCenter: () => void
  quotes: Quote[]
  onSelection: (selection: ReaderSelection | null) => void
  onQuoteOpen: (id: string, rect: Box) => void
}

export interface ReaderSelection {
  text: string
  anchor: string
  page?: number
  rect: Box
  clear: () => void
}
