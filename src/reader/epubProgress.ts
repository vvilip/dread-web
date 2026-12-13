export function settledPercentage({
  locationsReady,
  percentage,
  known,
}: {
  locationsReady: boolean
  percentage: number
  known: number
}): number {
  return locationsReady ? percentage : known
}
