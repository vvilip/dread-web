import type { ThemePreference } from '../state/settings'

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
  jump: JumpTarget | null
  theme: ThemePreference
  fontScale: number
  onLocation: (location: ReaderLocation) => void
  onReady: () => void
  onTapCenter: () => void
}
