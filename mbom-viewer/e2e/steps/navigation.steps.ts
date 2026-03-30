import { Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { CustomWorld } from '../support/world'

Then('パンくずリストに選択した品目コードが表示される', async function (this: CustomWorld) {
  const breadcrumb = this.page.locator('[aria-label="パンくず"]')
  await expect(breadcrumb).toBeVisible({ timeout: 5000 })
  // 最初の FG 品目（FG-001）が選択されることを確認
  await expect(breadcrumb).toContainText('FG-001', { timeout: 3000 })
})
