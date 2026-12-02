const PALETTE = [
  { bg: '#2F4858', ink: '#F3EDE2' },
  { bg: '#6B2D2D', ink: '#F7E9DC' },
  { bg: '#3D5A40', ink: '#EEF0E2' },
  { bg: '#4B3F72', ink: '#EDE8F7' },
  { bg: '#8A5A2B', ink: '#FBF1E3' },
  { bg: '#1F3B57', ink: '#E6EEF5' },
  { bg: '#7A3E5C', ink: '#F8E8EF' },
  { bg: '#C9B79C', ink: '#2A221A' },
] as const

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function coverStyle(seed: string) {
  return PALETTE[hash(seed) % PALETTE.length] ?? PALETTE[0]
}
