import { describe, expect, it } from 'vitest'
import { coverStyle } from './coverStyle'

describe('coverStyle', () => {
  it('is stable for the same seed', () => {
    expect(coverStyle('Dune')).toEqual(coverStyle('Dune'))
  })

  it('spreads different titles over the palette', () => {
    const colors = new Set(
      ['Dune', 'Neuromancer', 'Snow Crash', 'Ubik', 'Solaris', 'Emma'].map((t) => coverStyle(t).bg),
    )
    expect(colors.size).toBeGreaterThan(2)
  })
})
