import { describe, expect, it } from 'vitest'
import { barWeight, describeLoading, platesPerSide, warmupSets } from './warmup'

describe('warm-up sets', () => {
  it('knows which equipment uses a bar', () => {
    expect(barWeight('Barbell')).toBe(20)
    expect(barWeight('EZ Bar')).toBe(10)
    expect(barWeight('Dumbbell')).toBeNull()
  })

  it('ramps up to a heavy working set', () => {
    expect(warmupSets(100, 20)).toEqual([
      { weight: 20, reps: 10 }, { weight: 50, reps: 5 }, { weight: 70, reps: 3 }, { weight: 85, reps: 2 },
    ])
  })

  it('uses fewer steps for light weights and none for the empty bar', () => {
    // 50% and 70% of 30 kg round to no more than the bar, so only 85% is added.
    expect(warmupSets(30, 20)).toEqual([{ weight: 20, reps: 10 }, { weight: 25, reps: 2 }])
    expect(warmupSets(20, 20)).toEqual([])
    expect(warmupSets(0, 20)).toEqual([])
  })
})

describe('plates', () => {
  it('loads the heaviest plates first', () => {
    expect(platesPerSide(100, 20)).toEqual({ perSide: [25, 15], remainder: 0 })
    expect(platesPerSide(142.5, 20)).toEqual({ perSide: [25, 25, 10, 1.25], remainder: 0 })
  })

  it('reports weight the plates cannot make', () => {
    expect(platesPerSide(101, 20)).toEqual({ perSide: [25, 15], remainder: 1 })
  })

  it('handles the empty bar and weights below it', () => {
    expect(describeLoading(platesPerSide(20, 20))).toBe('Empty bar')
    expect(platesPerSide(10, 20).perSide).toEqual([])
    expect(describeLoading(platesPerSide(60, 20))).toBe('20')
  })
})
