import { pdfLocator, parsePdfLocator } from '../lib/locator'
import type { JumpTarget, ReaderLocation } from './types'

export const PERMILLE = 1000

export function hasPages(location: ReaderLocation): boolean {
  return location.page !== undefined && location.totalPages !== undefined
}

export function positionLabel(location: ReaderLocation): string {
  const percent = `${Math.round(location.percentage * 100)}%`
  return hasPages(location)
    ? `Page ${location.page} of ${location.totalPages} · ${percent}`
    : percent
}

export function seekTarget(location: ReaderLocation, raw: number): Omit<JumpTarget, 'seq'> {
  if (!hasPages(location)) return { percentage: raw / PERMILLE }
  if (parsePdfLocator(location.locator) !== null) return { locator: pdfLocator(raw) }
  const total = location.totalPages ?? 1
  return { percentage: total > 1 ? (raw - 1) / (total - 1) : 0 }
}
