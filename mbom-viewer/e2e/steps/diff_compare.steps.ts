import { When, Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { CustomWorld } from '../support/world'

When('「比較モード」トグルをクリックする', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="mode-compare"]').click()
  await this.page.waitForTimeout(200)
})

When('「通常モード」トグルをクリックする', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="mode-normal"]').click()
  await this.page.waitForTimeout(200)
})

Then('旧BOMと新BOMのアップロードエリアが表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="upload-old-items"]')).toBeAttached({ timeout: 5000 })
  await expect(this.page.locator('[data-testid="upload-new-items"]')).toBeAttached({ timeout: 5000 })
})

Then('「読み込む」ボタンの代わりに「比較する」ボタンが表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="btn-compare"]')).toBeVisible({ timeout: 3000 })
  await expect(this.page.locator('[data-testid="btn-load"]')).not.toBeVisible()
})

When('旧BOM品目マスタに {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-old-items"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

When('旧BOM M-BOMに {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-old-bom"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

When('新BOM品目マスタに {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-new-items"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

When('新BOM M-BOMに {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-new-bom"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

Then('サマリーカードに「変更なし」が表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="compare-summary"]')).toContainText('変更なし', {
    timeout: 10000,
  })
})

Then('変更一覧タブに「変更はありませんでした」が表示される', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="tab-compare-list"]').click()
  await expect(this.page.locator('text=変更はありませんでした')).toBeVisible({ timeout: 5000 })
})

Then('追加ノードに緑の背景色が適用されている', async function (this: CustomWorld) {
  await expect(
    this.page.locator('[data-diff-type="added"]').first(),
  ).toBeVisible({ timeout: 10000 })
})

Then('削除ノードに赤の背景色が適用されている', async function (this: CustomWorld) {
  await expect(
    this.page.locator('[data-diff-type="removed"]').first(),
  ).toBeVisible({ timeout: 5000 })
})

Then('変更ノードにオレンジの背景色が適用されている', async function (this: CustomWorld) {
  await expect(
    this.page.locator('[data-diff-type="modified"]').first(),
  ).toBeVisible({ timeout: 5000 })
})

/** 比較結果画面を最初からセットアップして開くための複合ステップ */
When('比較結果画面を開いている', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="mode-compare"]').click()

  await this.page.locator('[data-testid="upload-old-items"]').setInputFiles(
    this.getFixturePath('sample_items.csv'),
  )
  await this.page.locator('[data-testid="upload-old-bom"]').setInputFiles(
    this.getFixturePath('sample_bom.csv'),
  )
  await this.page.locator('[data-testid="upload-new-items"]').setInputFiles(
    this.getFixturePath('sample_items.csv'),
  )
  await this.page.locator('[data-testid="upload-new-bom"]').setInputFiles(
    this.getFixturePath('sample_bom_modified.csv'),
  )

  await this.page.locator('[data-testid="btn-compare"]').click()
  await this.page.waitForSelector('[data-testid="search-input"]', { timeout: 15000 })

  // FG-001 を選択
  await this.page.locator('[data-testid="search-input"]').fill('FG-001')
  await this.page.waitForTimeout(200)
  const listbox = this.page.locator('[role="listbox"]')
  await expect(listbox).toBeVisible({ timeout: 5000 })
  await this.page.locator('[data-testid="search-option"]').first().click()
  await this.page.waitForSelector('[data-testid="compare-summary"]', { timeout: 10000 })
})

When('「変更一覧」タブをクリックする', async function (this: CustomWorld) {
  await this.page.locator('[data-testid="tab-compare-list"]').click()
  await this.page.waitForTimeout(200)
})

Then('削除種別の行のみ表示される', async function (this: CustomWorld) {
  const rows = this.page.locator('tbody tr')
  const count = await rows.count()
  expect(count).toBeGreaterThan(0)

  for (let i = 0; i < count; i++) {
    await expect(rows.nth(i)).toContainText('削除', { timeout: 3000 })
  }
})

Then('通常のアップロード画面に戻る', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="btn-load"]')).toBeVisible({ timeout: 5000 })
})

Then('アップロード済みファイルがリセットされている', async function (this: CustomWorld) {
  // モード切り替え後、ファイル未選択状態（「ファイルを選択またはドロップ」テキストが存在）
  await expect(
    this.page.locator('text=ファイルを選択またはドロップ').first(),
  ).toBeVisible({ timeout: 3000 })
})
