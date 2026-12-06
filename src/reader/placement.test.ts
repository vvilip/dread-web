import { describe, expect, it } from 'vitest'
import { placeNear } from './placement'

const viewport = { width: 400, height: 800 }
const size = { width: 120, height: 40 }

describe('placeNear', () => {
  it('centers below the target', () => {
    expect(placeNear({ top: 100, bottom: 120, left: 100, right: 200 }, size, viewport)).toEqual({
      top: 130,
      left: 90,
    })
  })

  it('flips above the target when there is no room below', () => {
    expect(placeNear({ top: 740, bottom: 780, left: 100, right: 200 }, size, viewport)).toEqual({
      top: 690,
      left: 90,
    })
  })

  it('stays inside the viewport horizontally', () => {
    expect(placeNear({ top: 100, bottom: 120, left: 0, right: 20 }, size, viewport).left).toBe(12)
    expect(placeNear({ top: 100, bottom: 120, left: 380, right: 400 }, size, viewport).left).toBe(
      268,
    )
  })
})
