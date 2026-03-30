import { Then, When } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { CustomWorld } from '../support/world'

Then('検索候補が表示される', async function (this: CustomWorld) {
  const listbox = this.page.locator('[role="listbox"]')
  await expect(listbox).toBeVisible({ timeout: 5000 })
  await expect(this.page.locator('[role="option"]').first()).toBeVisible()
})

Then('候補に {string} タイプのバッジが表示される', async function (this: CustomWorld, typeLabel: string) {
  const listbox = this.page.locator('[role="listbox"]')
  await expect(listbox.locator(`text=${typeLabel}`).first()).toBeVisible({ timeout: 3000 })
})

Then('BOMツリーが表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[role="tree"]')).toBeVisible({ timeout: 10000 })
})

Then('ルートノードに品目コードと品名が表示される', async function (this: CustomWorld) {
  const rootItem = this.page.locator('[role="treeitem"]').first()
  await expect(rootItem).toBeVisible({ timeout: 5000 })
  // ルートノードに FG コードが含まれること
  await expect(rootItem).toContainText('FG-')
})

When('展開インジケーターを持つノードをクリックする', async function (this: CustomWorld) {
  // aria-expanded="false" のノード（子を持つが未展開）を探してクリック
  const collapsedNode = this.page.locator('[role="treeitem"][aria-expanded="false"]').first()
  await expect(collapsedNode).toBeVisible({ timeout: 5000 })
  await collapsedNode.click()
  await this.page.waitForTimeout(300)
})

Then('子ノードが表示される', async function (this: CustomWorld) {
  // 展開したノード後、展開済みノードが2件以上になること（ルート + 今展開したノード）
  const expandedNodes = this.page.locator('[role="treeitem"][aria-expanded="true"]')
  expect(await expandedNodes.count()).toBeGreaterThanOrEqual(2)
})

Then('全てのノードが展開された状態になる', async function (this: CustomWorld) {
  await this.page.waitForTimeout(300)
  // aria-expanded="false" のノードが 0 件であること
  const collapsedNodes = this.page.locator('[role="treeitem"][aria-expanded="false"]')
  await expect(collapsedNodes).toHaveCount(0, { timeout: 5000 })
})

Then('ルート直下のノードのみ表示される', async function (this: CustomWorld) {
  await this.page.waitForTimeout(300)
  // ルートノードは aria-expanded="false" になっている
  const rootItem = this.page.locator('[role="treeitem"]').first()
  await expect(rootItem).toHaveAttribute('aria-expanded', 'false', { timeout: 5000 })
  // ルートの子グループ（hidden クラス）は非表示
  const firstChildGroup = this.page.locator('[role="group"]').first()
  await expect(firstChildGroup).not.toBeVisible()
})

Then('歩留が1.0以外のノードに強調スタイルが適用されている', async function (this: CustomWorld) {
  // TreeNode.tsx が歩留 != 1.0 のとき data-testid="yield-highlight" を表示する
  const yieldHighlights = this.page.locator('[data-testid="yield-highlight"]')
  await expect(yieldHighlights.first()).toBeVisible({ timeout: 5000 })
  expect(await yieldHighlights.count()).toBeGreaterThan(0)
})
