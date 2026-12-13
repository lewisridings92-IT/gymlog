import { expect, test } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { onboard, tap } from './helpers.ts'

// Importing Apple Watch workouts from Apple Health.

// A date some days ago, written the way Apple's export writes dates.
const apple = (daysAgo: number) => `${new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 19).replace('T', ' ')} +0000`

test('imports from the Health export and skips workouts it already has the second time', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio/import')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="en_GB">
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="32.5" durationUnit="min" startDate="${apple(1)}" endDate="${apple(1)}">
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="5.1" unit="km"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="60" durationUnit="min" startDate="${apple(2)}" endDate="${apple(2)}"/>
</HealthData>`
  const file = { name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync({ 'apple_health_export/export.xml': strToU8(xml) })) }
  await page.locator('input[type="file"]').setInputFiles(file)

  await expect(page.getByText('Found 2 workouts.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Import Running/ })).toBeChecked()
  // Strength workouts are logged in ApexForm, so they start unticked.
  await expect(page.getByRole('checkbox', { name: /Import Traditional Strength Training/ })).not.toBeChecked()
  await tap(page.getByRole('button', { name: 'Import 1 workout' }))

  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await page.getByRole('link', { name: /Running/ }).click()
  await expect(page.getByText(/from Apple Watch/)).toBeVisible()
  await expect(page.getByText('5.1 km')).toBeVisible()

  // A later export includes the same workout: it's shown but can't be imported twice.
  await page.goto('./#/cardio/import')
  await page.locator('input[type="file"]').setInputFiles(file)
  await expect(page.getByText(/1 already in ApexForm/)).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Import Running/ })).toBeDisabled()
})

test('imports history from the Health app export file', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio/import')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="en_GB">
 <Record type="HKQuantityTypeIdentifierStepCount" unit="count" value="12" startDate="2025-01-01 09:00:00 +0000"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRowing" duration="20" durationUnit="min" startDate="2025-03-01 18:00:00 +0000" endDate="2025-03-01 18:20:00 +0000">
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceRowing" sum="4000" unit="m"/>
 </Workout>
 <Workout workoutActivityType="HKWorkoutActivityTypeCycling" duration="45" durationUnit="min" totalDistance="18.2" totalDistanceUnit="km" startDate="2025-03-02 07:00:00 +0000" endDate="2025-03-02 07:45:00 +0000"/>
</HealthData>`
  const zip = zipSync({ 'apple_health_export/export.xml': strToU8(xml) })
  await page.locator('input[type="file"]').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) })

  await expect(page.getByText('Found 2 workouts.')).toBeVisible()
  // Change the cycling to the elliptical before importing.
  await page.getByRole('combobox', { name: 'Activity' }).first().selectOption('elliptical')
  await tap(page.getByRole('button', { name: 'Import 2 workouts' }))
  await expect(page.getByRole('link', { name: /Elliptical/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Rowing.*4,000 m/ })).toBeVisible()
})

test('explains when the file is not a Health export', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio/import')
  await page.locator('input[type="file"]').setInputFiles({ name: 'photo.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync({ 'a.jpg': new Uint8Array([1]) })) })
  await expect(page.getByText(/doesn't look like an Apple Health export/)).toBeVisible()
})
