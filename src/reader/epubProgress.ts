export function estimatedPercentage({
  section,
  sections,
  page,
  pages,
}: {
  section: number
  sections: number
  page: number
  pages: number
}): number {
  if (sections <= 0) return 0
  const within = pages > 0 ? Math.max(0, page - 1) / pages : 0
  const raw = (section + within) / sections
  return Math.round(Math.min(1, Math.max(0, raw)) * 10_000) / 10_000
}

export function sectionAt(percentage: number, sections: number): number {
  const clamped = Math.min(1, Math.max(0, percentage))
  return Math.min(sections - 1, Math.max(0, Math.floor(clamped * sections)))
}
