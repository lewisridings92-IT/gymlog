import { expect, test } from '@playwright/test'
import { buildUpperLower, onboard, tap } from './helpers.ts'

// Cardio: logging, the timer, intervals, plan targets and finishers.

test('logs a run with distance and shows it on Home, in History and on the pace chart', async ({ page }) => {
  await onboard(page)
  await buildUpperLower(page)
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText('No cardio yet this week.')).toBeVisible()

  await page.getByRole('button', { name: 'Log cardio' }).click()
  await page.getByRole('button', { name: 'Running' }).click()
  await page.getByRole('textbox', { name: 'Minutes' }).fill('25')
  await page.getByRole('textbox', { name: 'Distance in km' }).fill('5')
  await expect(page.getByText('5:00 /km')).toBeVisible()
  await page.getByRole('radio', { name: /^8:/ }).click()
  await tap(page.getByRole('button', { name: 'Save session' }))

  // 25 hard minutes count double.
  await expect(page.getByText('50 / 150 min')).toBeVisible()
  await expect(page.getByText(/25 hard, counted double/)).toBeVisible()

  await page.getByRole('link', { name: 'History' }).click()
  await page.getByRole('link', { name: /Running/ }).click()
  await expect(page.getByText('8/10 · Hard')).toBeVisible()
  await expect(page.getByText('5:00 /km')).toBeVisible()

  await page.getByRole('link', { name: 'History' }).click()
  await page.getByRole('tab', { name: 'progress' }).click()
  await expect(page.getByText('Weekly cardio')).toBeVisible()
  await expect(page.getByText('Best (')).toBeVisible()
})

test('times a session with a pause, then saves it', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio')
  await page.getByRole('button', { name: 'Rowing' }).click()
  await page.getByRole('tab', { name: 'Timer' }).click()
  await page.getByRole('button', { name: 'Start rowing' }).click()
  await expect(page.getByRole('heading', { name: 'Rowing' })).toBeVisible()

  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByText('Paused')).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()

  // The timer keeps running while you look at other screens.
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText('Rowing in progress')).toBeVisible()
  await page.getByRole('link', { name: /Rowing in progress/ }).click()

  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'Rowing finished' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Minutes' }).fill('20')
  await page.getByRole('textbox', { name: 'Seconds' }).fill('0')
  await page.getByRole('textbox', { name: 'Distance in m' }).fill('4000')
  await expect(page.getByText('2:30 /500m')).toBeVisible()
  await tap(page.getByRole('button', { name: 'Save session' }))
  await expect(page.getByText('4,000 m')).toBeVisible()
  await expect(page.getByText('20:00')).toBeVisible()
})

test('runs an interval timer to the end', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cardio')
  await page.getByRole('button', { name: 'HIIT' }).click()
  await page.getByRole('tab', { name: 'Intervals' }).click()
  await page.getByRole('textbox', { name: 'Work seconds' }).fill('2')
  await page.getByRole('textbox', { name: 'Rest seconds' }).fill('1')
  await page.getByRole('textbox', { name: 'Rounds' }).fill('2')
  await expect(page.getByText('Total 0:05')).toBeVisible()
  await page.getByRole('button', { name: 'Start intervals' }).click()

  await expect(page.getByText(/Work · round 1 of 2/)).toBeVisible()
  await expect(page.getByText('Intervals done')).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Finish' }).click()
  await tap(page.getByRole('button', { name: 'Save session' }))
  await expect(page.getByText('2 × 2 s / 1 s')).toBeVisible()
})

test('sets a plan cardio target and a finisher, then starts the finisher after a workout', async ({ page }) => {
  await onboard(page)
  await buildUpperLower(page)

  await tap(page.getByRole('button', { name: 'Add a cardio target' }))
  await page.getByRole('combobox', { name: 'Activity' }).selectOption('cycle')
  await tap(page.getByRole('button', { name: 'Save target' }))
  await expect(page.getByText(/2 × 30 min easy cycling a week/)).toBeVisible()

  // Upper A is open: add a finisher in its Edit mode.
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await tap(page.getByRole('button', { name: 'Add cardio finisher' }))
  await page.getByRole('combobox', { name: 'Activity' }).last().selectOption('row')
  await tap(page.getByRole('button', { name: 'Save finisher' }))
  await expect(page.getByText('10 min easy rowing')).toBeVisible()

  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText(/2 × 30 min easy cycling · 0 of 2 done/)).toBeVisible()

  await page.getByRole('link', { name: /Next up Upper A/ }).click()
  await expect(page.getByText('Finisher after this session:')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Set 1 done' }).first().click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('link', { name: 'Start rowing' }).or(page.getByRole('button', { name: 'Start rowing' })).click()
  await expect(page.getByText('Finisher after Upper A')).toBeVisible()
})
