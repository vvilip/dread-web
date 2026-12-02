import { describe, expect, it } from 'vitest'
import { aStats } from '../test/fixtures'
import {
  dayLabel,
  formatDuration,
  heatmapWeeks,
  levelFor,
  monthLabels,
  rangeFor,
  sortStatsBooks,
} from './stats'
import type { StatsBook } from './types'

const today = new Date(2026, 10, 26)

describe('rangeFor', () => {
  it('maps presets to inclusive date ranges ending today', () => {
    expect(rangeFor('7d', today)).toEqual({ from: '2026-11-20', to: '2026-11-26' })
    expect(rangeFor('30d', today)).toEqual({ from: '2026-10-28', to: '2026-11-26' })
    expect(rangeFor('12m', today)).toEqual({ from: '2025-11-27', to: '2026-11-26' })
    expect(rangeFor('year', today)).toEqual({ from: '2026-01-01', to: '2026-11-26' })
    expect(rangeFor('all', today)).toEqual({ from: '2023-11-27', to: '2026-11-26' })
  })
})

describe('levelFor', () => {
  it('buckets pages into five intensity levels relative to the busiest day', () => {
    expect(levelFor(0, 40)).toBe(0)
    expect(levelFor(5, 40)).toBe(1)
    expect(levelFor(20, 40)).toBe(2)
    expect(levelFor(30, 40)).toBe(3)
    expect(levelFor(40, 40)).toBe(4)
    expect(levelFor(3, 0)).toBe(0)
  })
})

describe('heatmapWeeks', () => {
  const weeks = heatmapWeeks(
    [
      { date: '2026-11-25', pages: 40, seconds: 3600 },
      { date: '2026-11-24', pages: 10, seconds: 600 },
    ],
    today,
  )

  it('lays out 53 Monday-first weeks ending with the current week', () => {
    expect(weeks).toHaveLength(53)
    weeks.forEach((week) => expect(week).toHaveLength(7))
    const last = weeks[52] ?? []
    expect(last[0]?.date).toBe('2026-11-23')
    expect(last[3]?.date).toBe('2026-11-26')
    expect(last[4]).toBeNull()
    expect(weeks[0]?.[0]?.date).toBe('2025-11-24')
  })

  it('fills pages and levels', () => {
    const last = weeks[52] ?? []
    expect(last[2]).toMatchObject({ date: '2026-11-25', pages: 40, level: 4 })
    expect(last[1]).toMatchObject({ pages: 10, level: 1 })
    expect(last[0]).toMatchObject({ pages: 0, level: 0 })
  })

  it('labels the first week of each month', () => {
    const labels = monthLabels(weeks)
    expect(labels[0]).toEqual({ index: 0, label: 'Nov' })
    expect(labels.find((l) => l.label === 'Dec')?.index).toBe(1)
    expect(labels.at(-1)).toEqual({ index: 49, label: 'Nov' })
  })
})

describe('formatting', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0 min')
    expect(formatDuration(2700)).toBe('45 min')
    expect(formatDuration(5400)).toBe('1 h 30 min')
    expect(formatDuration(7200)).toBe('2 h')
  })

  it('describes a heatmap day', () => {
    expect(dayLabel({ date: '2026-11-25', pages: 34 })).toBe('34 pages on Wed, 25 Nov')
    expect(dayLabel({ date: '2026-11-24', pages: 1 })).toBe('1 page on Tue, 24 Nov')
    expect(dayLabel({ date: '2026-11-23', pages: 0 })).toBe('No reading on Mon, 23 Nov')
  })
})

describe('sortStatsBooks', () => {
  const b = (title: string, pages: number, pagesPerHour: number | null): StatsBook => ({
    bookId: title,
    title,
    author: null,
    status: 'READING',
    finishedAt: null,
    pages,
    seconds: 1,
    pagesPerHour,
  })
  const books = [b('slow', 50, 10), b('none', 80, null), b('fast', 20, 60)]

  it('sorts by pages or by speed with unknown speed last', () => {
    expect(sortStatsBooks(books, 'pages').map((x) => x.title)).toEqual(['none', 'slow', 'fast'])
    expect(sortStatsBooks(books, 'speed').map((x) => x.title)).toEqual(['fast', 'slow', 'none'])
  })

  it('keeps the stats fixture usable', () => {
    expect(aStats().days).toEqual([])
  })
})
