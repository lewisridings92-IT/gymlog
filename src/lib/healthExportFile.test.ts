import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { readHealthExport } from './healthExportFile'

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="en_GB">
 ${'<Record type="HKQuantityTypeIdentifierStepCount" unit="count" value="12" startDate="2026-12-14 09:00:00 +0000"/>\n'.repeat(2000)}
 <Workout workoutActivityType="HKWorkoutActivityTypeCycling" duration="45" durationUnit="min" totalDistance="18.2" totalDistanceUnit="km" startDate="2026-12-10 07:00:00 +0000" endDate="2026-12-10 07:45:00 +0000"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="30" durationUnit="min" startDate="2026-12-11 12:00:00 +0000" endDate="2026-12-11 12:30:00 +0000">
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="2.4" unit="km"/>
 </Workout>
</HealthData>`

describe('reading the Health export file', () => {
  it('reads workouts from export.zip, skipping the clinical records file', async () => {
    const zip = zipSync({
      'apple_health_export/export_cda.xml': strToU8('<?xml version="1.0"?><ClinicalDocument/>'),
      'apple_health_export/export.xml': strToU8(XML),
    })
    const progress: number[] = []
    const workouts = await readHealthExport(new Blob([zip as BlobPart]), (f) => progress.push(f))
    expect(workouts.map((w) => [w.activity, w.duration_sec, w.distance_m])).toEqual([['cycle', 2700, 18200], ['walk', 1800, 2400]])
    expect(progress.at(-1)).toBe(1)
  })

  it('reads export.xml directly', async () => {
    const workouts = await readHealthExport(Object.assign(new Blob([XML]), { name: 'export.xml' }))
    expect(workouts).toHaveLength(2)
  })

  it('explains when the file is something else', async () => {
    await expect(readHealthExport(new Blob(['not a zip at all, sorry']))).rejects.toThrow(/Apple Health export/)
    const zip = zipSync({ 'photo.jpg': new Uint8Array([1, 2, 3]) })
    await expect(readHealthExport(new Blob([zip as BlobPart]))).rejects.toThrow(/Apple Health export/)
  })
})
