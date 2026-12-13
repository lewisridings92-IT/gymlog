import { expect, type Locator, type Page, test } from '@playwright/test'

// The main journeys through the app, on a phone-sized screen.

// Scrolls a control to the middle of the screen before tapping it, as a person
// would, so the sticky Save bar and tab bar don't cover it.
async function tap(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await target.click()
}

// Goes through the four profile steps with the default answers.
async function onboard(page: Page) {
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Your schedule' })).toBeVisible()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible()
}

// Builds an Upper / Lower plan from the template and saves it.
async function buildUpperLower(page: Page) {
  await page.getByRole('link', { name: /Create my own/ }).click()
  await page.getByRole('button', { name: /Upper \/ Lower/ }).click()
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.getByRole('heading', { name: 'My plan' })).toBeVisible()
}

test('sets up, builds a plan from a template and renames a day', async ({ page }) => {
  await onboard(page)
  await buildUpperLower(page)
  await expect(page.getByText('Custom', { exact: true })).toBeVisible()
  await expect(page.getByText('Week 1 of 6')).toBeVisible()

  await page.getByRole('button', { name: 'Rename Upper A' }).click()
  await page.getByRole('textbox', { name: 'Day name' }).fill('Upper')
  await page.getByRole('textbox', { name: 'Day name' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Rename Upper', exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Next up Upper/ })).toBeVisible()
})

test('duplicates a day and undoes removing it in the builder', async ({ page }) => {
  await onboard(page)
  await page.getByRole('link', { name: /Create my own/ }).click()
  await page.getByRole('button', { name: /Push \/ Pull \/ Legs/ }).click()
  await tap(page.getByRole('button', { name: 'Duplicate' }))
  await expect(page.getByRole('button', { name: /^Push copy/ })).toBeVisible()

  await tap(page.getByRole('button', { name: 'Remove day' }))
  await expect(page.getByRole('button', { name: /^Push copy/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /^Push copy/ })).toBeVisible()
})

test('logs a workout with a swap, warm-ups and notes, then moves on to the next day', async ({ page }) => {
  await onboard(page)
  await buildUpperLower(page)
  await page.getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: /Next up Upper A/ }).click()
  await expect(page.getByRole('heading', { name: 'Upper A' })).toBeVisible()

  // Warm-ups and plates for 60 kg on the bench.
  await page.getByRole('textbox', { name: 'Set 1 weight in kg' }).first().fill('60')
  await page.getByRole('button', { name: 'Warm-up & plates' }).first().click()
  await expect(page.getByText('Plates per side on a 20 kg bar')).toBeVisible()
  await expect(page.getByRole('row', { name: /Working 60 kg 20/ })).toBeVisible()

  // Swap the row for a dumbbell row.
  await page.getByRole('button', { name: 'Swap' }).nth(1).click()
  await page.getByRole('button', { name: /^Chest-Supported DB Row/ }).click()
  await expect(page.getByText('Swapped in for Barbell Row')).toBeVisible()

  await page.getByRole('checkbox', { name: 'Set 1 done' }).first().click()
  await tap(page.getByRole('checkbox', { name: 'Set 1 done' }).nth(1))
  await page.getByRole('button', { name: 'Add note' }).first().click()
  await page.getByRole('textbox').filter({ hasText: '' }).first().fill('Pause on the chest')
  await page.getByRole('textbox', { name: 'Session notes' }).fill('Good session')

  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible()
  await expect(page.getByText('Good session')).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()

  await expect(page.getByRole('link', { name: /Next up Lower A/ })).toBeVisible()
  await page.getByRole('link', { name: 'Upper A', exact: false }).filter({ hasText: 'min ·' }).first().click()
  await expect(page.getByText('“Pause on the chest”')).toBeVisible()
  await expect(page.getByText('Swapped in for Barbell Row')).toBeVisible()
})

test('adds your own exercise to a plan', async ({ page }) => {
  await onboard(page)
  await page.getByRole('link', { name: /Create my own/ }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('button', { name: /Create your own/ }).click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Viking Press')
  await page.getByRole('combobox', { name: 'Muscle group' }).selectOption('Shoulders')
  await page.getByRole('combobox', { name: 'Equipment' }).selectOption('Machine')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await expect(page.getByText('Viking Press')).toBeVisible()

  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'My exercises' }).or(page.getByText('My exercises'))).toBeVisible()
  await expect(page.getByText('Shoulders · Machine · Compound')).toBeVisible()
})

test('restores a backup on a fresh phone', async ({ page, browser }) => {
  // Make Export download the file instead of opening the share sheet.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined })
  })
  await onboard(page)
  await buildUpperLower(page)
  await page.getByRole('link', { name: 'Settings' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const file = await (await download).path()

  // A new browser context has empty storage, like a new phone.
  const fresh = await browser.newPage()
  await onboard(fresh)
  await fresh.getByRole('link', { name: 'Settings' }).click()
  await fresh.locator('input[type="file"]').setInputFiles(file)
  await fresh.getByRole('button', { name: 'Replace and restore' }).click()
  await fresh.goto('./#/plan')
  await expect(fresh.getByRole('heading', { name: 'My plan' })).toBeVisible()
  await fresh.close()
})
