import type { Equipment } from '@/db/types'

// Warm-up sets and plate loading for barbell lifts.

// Empty bar weight in kg; null for equipment that isn't loaded with plates.
export function barWeight(equipment: Equipment): number | null {
  if (equipment === 'Barbell') return 20
  if (equipment === 'EZ Bar') return 10
  return null
}

export interface WarmupSet {
  weight: number
  reps: number
}

// Ramp-up sets before the first working set: the empty bar, then about 50%,
// 70% and 85% of the working weight, rounded to 2.5 kg. Steps that would be
// no heavier than the one before, or as heavy as the working weight, are left
// out, so light lifts get fewer warm-ups.
export function warmupSets(workKg: number, bar: number): WarmupSet[] {
  if (workKg <= bar) return []
  const steps: WarmupSet[] = [{ weight: bar, reps: 10 }]
  for (const [pct, reps] of [[0.5, 5], [0.7, 3], [0.85, 2]] as const) {
    const weight = Math.round((workKg * pct) / 2.5) * 2.5
    if (weight > steps[steps.length - 1].weight && weight < workKg) steps.push({ weight, reps })
  }
  return steps
}

export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

export interface Loading {
  perSide: number[] // heaviest first
  // Weight that can't be made with the plates (e.g. 101 kg leaves 1 kg).
  remainder: number
}

// The plates to put on each side of the bar for a total weight.
export function platesPerSide(totalKg: number, bar: number, plates = PLATES): Loading {
  let side = Math.max(0, (totalKg - bar) / 2)
  const perSide: number[] = []
  for (const p of plates) {
    while (side >= p - 1e-9) {
      perSide.push(p)
      side -= p
    }
  }
  return { perSide, remainder: Math.round(side * 2 * 100) / 100 }
}

// "20 + 10 + 2.5" for display; "Empty bar" when no plates are needed.
export function describeLoading(loading: Loading): string {
  return loading.perSide.length ? loading.perSide.join(' + ') : 'Empty bar'
}
