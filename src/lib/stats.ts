import type { StatsBook, StatsDay, StatsRange } from './types'

export type RangePreset = '7d' | '30d' | '12m' | 'year' | 'all'

export interface HeatCell {
  date: string
  pages: number
  seconds: number
  level: number
}

export type HeatWeek = (HeatCell | null)[]

const WEEKS = 53

export function isoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseDate(iso: string): Date {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function rangeFor(preset: RangePreset, today: Date = new Date()): StatsRange {
  const to = isoDate(today)
  switch (preset) {
    case '7d':
      return { from: isoDate(addDays(today, -6)), to }
    case '30d':
      return { from: isoDate(addDays(today, -29)), to }
    case '12m':
      return {
        from: isoDate(
          addDays(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()), 1),
        ),
        to,
      }
    case 'year':
      return { from: isoDate(new Date(today.getFullYear(), 0, 1)), to }
    case 'all':
      return {
        from: isoDate(
          addDays(new Date(today.getFullYear() - 3, today.getMonth(), today.getDate()), 1),
        ),
        to,
      }
  }
}

export function levelFor(pages: number, max: number): number {
  if (pages <= 0 || max <= 0) return 0
  const ratio = pages / max
  if (ratio <= 0.25) return 1
  if (ratio <= 0.5) return 2
  if (ratio <= 0.75) return 3
  return 4
}

export function heatmapWeeks(days: StatsDay[], today: Date = new Date()): HeatWeek[] {
  const byDate = new Map(days.map((day) => [day.date, day]))
  const max = days.reduce((top, day) => Math.max(top, day.pages), 0)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const mondayOffset = (end.getDay() + 6) % 7
  const start = addDays(end, -mondayOffset - (WEEKS - 1) * 7)

  return Array.from({ length: WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = addDays(start, week * 7 + weekday)
      if (date.getTime() > end.getTime()) return null
      const iso = isoDate(date)
      const day = byDate.get(iso)
      const pages = day?.pages ?? 0
      return { date: iso, pages, seconds: day?.seconds ?? 0, level: levelFor(pages, max) }
    }),
  )
}

export function monthLabels(weeks: HeatWeek[]): { index: number; label: string }[] {
  const labels: { index: number; label: string }[] = []
  let previous = -1
  weeks.forEach((week, index) => {
    const first = week[0]
    if (!first) return
    const month = parseDate(first.date).getMonth()
    if (month !== previous) {
      labels.push({
        index,
        label: parseDate(first.date).toLocaleDateString('en-GB', { month: 'short' }),
      })
      previous = month
    }
  })
  return labels
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function dayLabel({ date, pages }: { date: string; pages: number }): string {
  const parsed = parseDate(date)
  const weekday = parsed.toLocaleDateString('en-GB', { weekday: 'short' })
  const day = parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const when = `${weekday}, ${day}`
  if (pages <= 0) return `No reading on ${when}`
  return `${pages} ${pages === 1 ? 'page' : 'pages'} on ${when}`
}

export function sortStatsBooks(books: StatsBook[], by: 'pages' | 'speed'): StatsBook[] {
  return [...books].sort((a, b) => {
    if (by === 'pages') return b.pages - a.pages
    if (a.pagesPerHour === null) return b.pagesPerHour === null ? 0 : 1
    if (b.pagesPerHour === null) return -1
    return b.pagesPerHour - a.pagesPerHour
  })
}

export function averageSpeed(pages: number, seconds: number): number | null {
  return seconds > 0 ? pages / (seconds / 3600) : null
}
