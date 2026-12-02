import { pdfLocator } from '../lib/locator'
import type { ReaderLocation } from './types'

export function pdfLocation(
  page: number,
  totalPages: number,
  offset = 0,
): Required<ReaderLocation> {
  const clamped = Math.min(Math.max(1, page), Math.max(1, totalPages))
  return {
    locator: pdfLocator(clamped, offset),
    percentage: clamped / Math.max(1, totalPages),
    page: clamped,
    totalPages,
  }
}

export function pageFromPercentage(percentage: number, totalPages: number): number {
  return Math.min(totalPages, Math.max(1, Math.round(percentage * totalPages)))
}
