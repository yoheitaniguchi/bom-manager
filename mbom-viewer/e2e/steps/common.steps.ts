import { Given, When, Then } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { CustomWorld } from '../support/world'

// ── 前提条件 ──────────────────────────────────────────

Given('アプリのトップページを開いている', async function (this: CustomWorld) {
  // Before フックですでにページへ遷移済み。タイトル存在を確認する
  await expect(this.page.locator('h1')).toBeVisible({ timeout: 10000 })
})

// ── ファイルアップロード（通常モード） ──────────────────

When('品目マスタCSV {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-items"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

When('M-BOM CSV {string} をアップロードする', async function (this: CustomWorld, filename: string) {
  await this.page.locator('[data-testid="upload-bom"]').setInputFiles(
    this.getFixturePath(filename),
  )
})

When('品目マスタに {string} ファイルをアップロードしようとする', async function (this: CustomWorld, ext: string) {
  await this.page.locator('[data-testid="upload-items"]').setInputFiles({
    name: `test${ext}`,
    mimeType: 'text/plain',
    buffer: Buffer.from('test content'),
  })
})

// ── ボタン操作 ──────────────────────────────────────────

When(/^「(.+?)」ボタンをクリックする$/, async function (this: CustomWorld, buttonText: string) {
  if (buttonText === '読み込む') {
    await this.page.locator('[data-testid="btn-load"]').click()
    await this.page.waitForSelector('[data-testid="data-summary"]', { timeout: 15000 })
  } else if (buttonText === '比較する') {
    await this.page.locator('[data-testid="btn-compare"]').click()
    await this.page.waitForSelector('[data-testid="search-input"]', { timeout: 15000 })
  } else if (buttonText === '全展開') {
    await this.page.locator('[data-testid="btn-expand-all"]').click()
  } else if (buttonText === '全折りたたみ') {
    await this.page.locator('[data-testid="btn-collapse-all"]').click()
  } else {
    await this.page.getByRole('button', { name: buttonText }).click()
  }
})

When('「検索に戻る」リンクをクリックする', async function (this: CustomWorld) {
  await this.page.getByText('検索に戻る').first().click()
  await this.page.waitForTimeout(300)
})

// ── 検索 ──────────────────────────────────────────────

When('検索ボックスに {string} と入力する', async function (this: CustomWorld, query: string) {
  const input = this.page.locator('[data-testid="search-input"]')
  await expect(input).toBeVisible({ timeout: 5000 })
  await input.fill(query)
  await this.page.waitForTimeout(200)
})

When('最初の候補をクリックする', async function (this: CustomWorld) {
  const listbox = this.page.locator('[role="listbox"]')
  const searchInput = this.page.locator('[data-testid="search-input"]')

  // リストボックスが未表示なら FG を検索して候補を出す
  if (!await listbox.isVisible()) {
    await searchInput.click()
    await searchInput.fill('FG')
    await this.page.waitForTimeout(200)
  }

  await expect(listbox).toBeVisible({ timeout: 5000 })
  const firstOption = this.page.locator('[data-testid="search-option"]').first()
  await expect(firstOption).toBeVisible({ timeout: 3000 })
  await firstOption.click()
  await this.page.waitForTimeout(500)
})

// ── 表示確認 ──────────────────────────────────────────

Then('品番検索画面が表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="search-input"]')).toBeVisible({ timeout: 10000 })
})

Then(/^「品目マスタ：.+件」のサマリーが表示される$/, async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="data-summary"]')).toContainText('品目マスタ', {
    timeout: 5000,
  })
})

Then(/^「CSVファイルを選択してください」のエラーが表示される$/, async function (this: CustomWorld) {
  // FileUploadPanel 内のエラー（role="alert"）が表示される
  const alert = this.page.locator('[data-testid="upload-error"]')
  await expect(alert).toBeVisible({ timeout: 5000 })
  await expect(alert).toContainText('.csv')
})

Then(/^「(.+?)」ボタンが非活性である$/, async function (this: CustomWorld, buttonText: string) {
  if (buttonText === '読み込む') {
    await expect(this.page.locator('[data-testid="btn-load"]')).toBeDisabled()
  } else {
    await expect(this.page.getByRole('button', { name: buttonText })).toBeDisabled()
  }
})

Then('アップロード画面が表示される', async function (this: CustomWorld) {
  await expect(this.page.locator('[data-testid="btn-load"]')).toBeVisible({ timeout: 5000 })
})
