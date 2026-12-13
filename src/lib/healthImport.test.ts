import { describe, expect, it } from 'vitest'
import {
  isDuplicate, mapAppleType, parseCalories, parseDate, parseDistance, parseDuration, parseShortcutJson, parseWorkoutElement,
  prepareImport, WorkoutScanner,
} from './healthImport'

describe('workout types', () => {
  it('maps Apple names from the export and from Shortcuts', () => {
    expect(mapAppleType('HKWorkoutActivityTypeRunning')).toBe('run')
    expect(mapAppleType('Outdoor Run')).toBe('run')
    expect(mapAppleType('Indoor Cycle')).toBe('cycle')
    expect(mapAppleType('HKWorkoutActivityTypeRowing')).toBe('row')
    expect(mapAppleType('HKWorkoutActivityTypeHiking')).toBe('walk')
    expect(mapAppleType('HKWorkoutActivityTypeElliptical')).toBe('elliptical')
    expect(mapAppleType('HKWorkoutActivityTypeStairClimbing')).toBe('stairs')
    expect(mapAppleType('Pool Swim')).toBe('swim')
    expect(mapAppleType('HKWorkoutActivityTypeHighIntensityIntervalTraining')).toBe('hiit')
    expect(mapAppleType('HKWorkoutActivityTypeTraditionalStrengthTraining')).toBe('strength')
    expect(mapAppleType('Functional Strength Training')).toBe('strength')
    expect(mapAppleType('HKWorkoutActivityTypeYoga')).toBe('other')
  })
})

describe('values with units', () => {
  it('reads durations', () => {
    expect(parseDuration('32.5 min')).toBe(1950)
    expect(parseDuration('1:02:15')).toBe(3735)
    expect(parseDuration('32:10')).toBe(1930)
    expect(parseDuration('1.5 hr')).toBe(5400)
    expect(parseDuration('1950 s')).toBe(1950)
    expect(parseDuration(30)).toBe(1800)
    expect(parseDuration(1800, 's')).toBe(1800)
    expect(parseDuration('')).toBeNull()
  })

  it('reads distances into metres', () => {
    expect(parseDistance('5.1 km')).toBe(5100)
    expect(parseDistance('3.1 mi')).toBe(4989)
    expect(parseDistance('2,000 m')).toBe(2000)
    expect(parseDistance(4.2)).toBe(4200)
    expect(parseDistance('0 km')).toBeNull()
  })

  it('reads energy into kcal', () => {
    expect(parseCalories('350 kcal')).toBe(350)
    expect(parseCalories('1464 kJ')).toBe(350)
    expect(parseCalories('Cal')).toBeNull()
  })

  it('reads dates from the export, Shortcuts and ISO', () => {
    expect(parseDate('2026-12-14 07:30:00 +0000')).toBe('2026-12-14T07:30:00.000Z')
    expect(parseDate('2026-06-14 07:30:00 +0100')).toBe('2026-06-14T06:30:00.000Z')
    expect(parseDate('2026-12-14T07:30:00Z')).toBe('2026-12-14T07:30:00.000Z')
    expect(parseDate('14 Dec 2026 at 07:30')).toBe(new Date(2026, 11, 14, 7, 30).toISOString())
    expect(parseDate('nonsense')).toBeNull()
  })
})

describe('from the Shortcut', () => {
  it('reads the copied list, skipping entries it cannot use', () => {
    const text = `[
      {"type":"Outdoor Run","start":"2026-12-14T07:30:00Z","duration_min":"32.5 min","distance":"5.1 km","calories":"350 kcal","avg_hr":"152"},
      {"type":"Traditional Strength Training","start":"2026-12-13T18:00:00Z","duration_min":"60 min"},
      {"type":"Indoor Cycle","start":"2026-12-12T07:00:00Z","duration_min":"","distance":""},
    ]`
    const result = parseShortcutJson(text)
    expect('error' in result).toBe(false)
    if ('error' in result) return
    expect(result.skipped).toBe(1)
    expect(result.workouts[0]).toEqual({
      start: '2026-12-14T07:30:00.000Z', activity: 'run', duration_sec: 1950, distance_m: 5100, calories: 350, avg_hr: 152,
      appleType: 'Outdoor Run', strength: false,
    })
    expect(result.workouts[1]).toMatchObject({ strength: true, duration_sec: 3600 })
  })

  it('accepts objects joined without brackets, and { workouts: [...] }', () => {
    const joined = parseShortcutJson('{"type":"Rower","start":"2026-12-14T07:00:00Z","duration_min":20},{"type":"Walk","start":"2026-12-14T12:00:00Z","duration_min":30}')
    expect('workouts' in joined && joined.workouts.map((w) => w.activity)).toEqual(['row', 'walk'])
    const wrapped = parseShortcutJson('{"workouts":[{"type":"Hiit","start":"2026-12-14T07:00:00Z","duration_min":15}]}')
    expect('workouts' in wrapped && wrapped.workouts[0].activity).toBe('hiit')
  })

  it('reads one object per line with trailing commas, as the Shortcut copies them', () => {
    const copied = [
      '{"type":"Outdoor Run","start":"2026-12-14T07:30:00Z","duration_min":"30 min"},',
      '{"type":"Rower","start":"2026-12-13T07:30:00Z","duration_min":"20 min"},',
      '',
    ].join('\n')
    const result = parseShortcutJson(copied)
    expect('workouts' in result && result.workouts.map((w) => w.activity)).toEqual(['run', 'row'])
  })

  it('explains when the clipboard holds something else', () => {
    expect(parseShortcutJson('hello')).toMatchObject({ error: expect.stringMatching(/Shortcut/) })
    expect(parseShortcutJson('42')).toMatchObject({ error: expect.stringMatching(/No workouts/) })
  })
})

// A cut-down export.xml: mostly records, a few workouts in old and new styles.
const EXPORT = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="en_GB">
 <Record type="HKQuantityTypeIdentifierHeartRate" unit="count/min" value="61" startDate="2026-12-14 07:00:00 +0000"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="32.5" durationUnit="min" sourceName="Apple Watch" startDate="2026-12-14 07:30:00 +0000" endDate="2026-12-14 08:02:30 +0000">
  <MetadataEntry key="HKIndoorWorkout" value="0"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" startDate="x" endDate="y" sum="5.1" unit="km"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="x" endDate="y" sum="350.4" unit="kcal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="x" endDate="y" average="151.6" minimum="98" maximum="171" unit="count/min"/>
 </Workout>
 <Record type="HKQuantityTypeIdentifierStepCount" unit="count" value="120" startDate="2026-12-14 09:00:00 +0000"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRowing" duration="20" durationUnit="min" totalDistance="4000" totalDistanceUnit="m" totalEnergyBurned="210" totalEnergyBurnedUnit="kcal" startDate="2025-03-01 18:00:00 +0000" endDate="2025-03-01 18:20:00 +0000"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="61" durationUnit="min" startDate="2026-12-13 18:00:00 +0000" endDate="2026-12-13 19:01:00 +0000">
 </Workout>
</HealthData>`

describe('from the Health export', () => {
  it('reads new-style workouts with statistics', () => {
    const block = EXPORT.slice(EXPORT.indexOf('<Workout'), EXPORT.indexOf('</Workout>') + 10)
    expect(parseWorkoutElement(block)).toEqual({
      start: '2026-12-14T07:30:00.000Z', activity: 'run', duration_sec: 1950, distance_m: 5100, calories: 350, avg_hr: 152,
      appleType: 'HKWorkoutActivityTypeRunning', strength: false,
    })
  })

  it('finds every workout however the text is split into chunks', () => {
    for (const size of [7, 50, 333, EXPORT.length]) {
      const scanner = new WorkoutScanner()
      for (let i = 0; i < EXPORT.length; i += size) scanner.push(EXPORT.slice(i, i + size))
      expect(scanner.workouts.map((w) => [w.activity, w.duration_sec, w.distance_m ?? null, w.strength])).toEqual([
        ['run', 1950, 5100, false],
        ['row', 1200, 4000, false],
        ['other', 3660, null, true],
      ])
    }
  })
})

describe('duplicates', () => {
  it('spots sessions already logged within a few minutes', () => {
    expect(isDuplicate({ start: '2026-12-14T07:30:00Z' }, [{ date: '2026-12-14T07:32:00Z' }])).toBe(true)
    expect(isDuplicate({ start: '2026-12-14T07:30:00Z' }, [{ date: '2026-12-14T08:30:00Z' }])).toBe(false)
  })

  it('sorts newest first and drops repeats within the import', () => {
    const w = (start: string) => ({ start, activity: 'run' as const, duration_sec: 60, appleType: 'Run', strength: false })
    expect(prepareImport([w('2026-12-01T07:00:00Z'), w('2026-12-03T07:00:00Z'), w('2026-12-03T07:01:00Z')]).map((x) => x.start))
      .toEqual(['2026-12-03T07:01:00Z', '2026-12-01T07:00:00Z'])
  })
})
