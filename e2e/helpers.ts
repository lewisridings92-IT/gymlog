import { expect, type Locator, type Page } from '@playwright/test'

// Steps shared by the end-to-end tests.

// Scrolls a control to the middle of the screen before tapping it, as a person
// would, so the sticky Save bar and tab bar don't cover it.
export async function tap(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await target.click()
}

// Goes through the four profile steps with the default answers.
export async function onboard(page: Page) {
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Your schedule' })).toBeVisible()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible()
}

// Builds an Upper / Lower plan from the template and saves it.
export async function buildUpperLower(page: Page) {
  await page.getByRole('link', { name: /Create my own/ }).click()
  await page.getByRole('button', { name: /Upper \/ Lower/ }).click()
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.getByRole('heading', { name: 'My plan' })).toBeVisible()
}
