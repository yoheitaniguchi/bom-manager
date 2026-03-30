import { When, Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { CustomWorld } from '../support/world'

When('「Where-Used」タブをクリックする', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="tab-whereused"]').click()
  await this.page.waitForTimeout(200)
})

Then('Where-Used検索ボックスが表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="search-input"]')).toBeVisible({ timeout: 5000 })
})

Then('検索候補にFGタイプの品目が表示されない', async function (this: CustomWorld) {
  // Where-Used では FG 品目が除外されるため "FG-001" 検索で候補なし
  const input = this.page.locator('[data-testid="search-input"]')
  await input.fill('FG-001')
  await this.page.waitForTimeout(200)

  const listbox = this.page.locator('[role="listbox"]')
  await expect(listbox).toBeVisible({ timeout: 3000 })

  // 「該当する品目が見つかりません」が表示されるはず
  await expect(listbox.locator('text=該当する品目が見つかりません')).toBeVisible({ timeout: 3000 })
})

Then('Where-Used結果画面が表示される', async function (this: CustomWorld) {
  // WhereUsedView が表示される（パンくずに "Where-Used：" が含まれる）
  await expect(this.page.locator('text=Where-Used：')).toBeVisible({ timeout: 10000 })
})

Then('サマリーカードに「使用箇所」の件数が表示される', async function (this: CustomWorld) {
  const summary = this.page.locator('[data-testid="where-used-summary"]')
  await expect(summary).toBeVisible({ timeout: 5000 })
  await expect(summary).toContainText('使用箇所')
})

Then('ツリーが上位方向に展開されている', async function (this: CustomWorld) {
  // WhereUsedView で role="tree" が表示されている
  await expect(this.page.locator('[role="tree"]')).toBeVisible({ timeout: 5000 })
  await expect(this.page.locator('[role="treeitem"]').first()).toBeVisible()
})

When('検索ボックスに使用箇所のない品目コードを入力する', async function (this: CustomWorld) {
  // RAW-099 は sample_items.csv に存在するが BOM レコードは持たない
  const input = this.page.locator('[data-testid="search-input"]')
  await input.fill('RAW-099')
  await this.page.waitForTimeout(200)
})

Then('「どのBOMにも使用されていません」のメッセージが表示される', async function (this: CustomWorld) {
  await expect(
    this.page.locator('text=どのBOMにも使用されていません'),
  ).toBeVisible({ timeout: 10000 })
})
