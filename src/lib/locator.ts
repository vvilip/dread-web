const PDF_LOCATOR = /^page:([1-9]\d*)(?:@(0(?:\.\d+)?|1(?:\.0+)?))?$/

export interface PdfPosition {
  page: number
  offset: number
}

function roundOffset(offset: number): number {
  return Math.round(Math.min(1, Math.max(0, offset)) * 10_000) / 10_000
}

export function pdfLocator(page: number, offset = 0): string {
  const rounded = roundOffset(offset)
  return rounded > 0 ? `page:${page}@${rounded.toFixed(4)}` : `page:${page}`
}

export function parsePdfPosition(locator: string): PdfPosition | null {
  const match = PDF_LOCATOR.exec(locator)
  if (!match?.[1]) return null
  return { page: Number(match[1]), offset: match[2] ? Number(match[2]) : 0 }
}

export function parsePdfLocator(locator: string): number | null {
  return parsePdfPosition(locator)?.page ?? null
}

export function describeLocation(progress: { locator: string; percentage: number }): string {
  const page = parsePdfLocator(progress.locator)
  return page !== null ? `page ${page}` : `${Math.round(progress.percentage * 100)}%`
}
