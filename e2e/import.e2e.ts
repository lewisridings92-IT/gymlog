import { expect, test } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { onboard, tap } from './helpers.ts'

// Importing Apple Watch workouts from Apple Health.

const now = Date.now()
const iso = (daysAgo: number) => new Date(now - daysAgo * 86_400_000).toISOString()

test('imports workouts copied by the Shortcut and skips them the second time', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio/import')
  const copied = [
    `{"type":"Outdoor Run","start":"${iso(1)}","duration_min":"32.5 min","distance":"5.1 km","calories":"350 kcal"},`,
    `{"type":"Traditional Strength Training","start":"${iso(2)}","duration_min":"60 min","distance":"","calories":"300 kcal"},`,
  ].join('\n')

  await page.getByRole('button', { name: 'Paste by hand instead' }).click()
  await page.getByRole('textbox', { name: 'Workouts from the Shortcut' }).fill(copied)
  await page.getByRole('button', { name: 'Read workouts' }).click()

  await expect(page.getByText('Found 2 workouts.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Import Outdoor Run/ })).toBeChecked()
  // Strength workouts are logged in ApexForm, so they start unticked.
  await expect(page.getByRole('checkbox', { name: /Import Traditional Strength Training/ })).not.toBeChecked()
  await tap(page.getByRole('button', { name: 'Import 1 workout' }))

  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await page.getByRole('link', { name: /Running/ }).click()
  await expect(page.getByText(/from Apple Watch/)).toBeVisible()
  await expect(page.getByText('5.1 km')).toBeVisible()

  // Running the Shortcut again doesn't create a second copy.
  await page.goto('./#/cardio/import')
  await page.getByRole('button', { name: 'Paste by hand instead' }).click()
  await page.getByRole('textbox', { name: 'Workouts from the Shortcut' }).fill(copied)
  await page.getByRole('button', { name: 'Read workouts' }).click()
  await expect(page.getByText('Already in ApexForm')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Import Outdoor Run/ })).toBeDisabled()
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
