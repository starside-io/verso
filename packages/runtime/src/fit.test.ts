import { describe, expect, it } from 'vitest'
import { SHIFT_SLACK, bodyShift } from './fit.js'

const HEIGHT = 760

describe('bodyShift', () => {
  it('leaves a body with little free height where it is', () => {
    expect(bodyShift(0, HEIGHT)).toBe(0)
    expect(bodyShift(SHIFT_SLACK * HEIGHT, HEIGHT)).toBe(0)
  })

  it('puts 45% of a large free height above the body', () => {
    expect(bodyShift(0.9 * HEIGHT, HEIGHT)).toBeCloseTo(0.45 * 0.9 * HEIGHT)
    expect(bodyShift(0.2 * HEIGHT, HEIGHT, 0.06)).toBeCloseTo(0.45 * 0.2 * HEIGHT)
  })

  it('never jumps: a pixel of free height moves the body by less than a pixel', () => {
    for (const slack of [SHIFT_SLACK, 0.06]) {
      for (let free = 0; free < HEIGHT; free++) {
        const step = bodyShift(free + 1, HEIGHT, slack) - bodyShift(free, HEIGHT, slack)
        expect(step).toBeGreaterThanOrEqual(0)
        expect(step).toBeLessThan(1)
      }
    }
  })
})
