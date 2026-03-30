import { setWorldConstructor, World } from '@cucumber/cucumber'
import type { IWorldOptions } from '@cucumber/cucumber'
import type { Browser, BrowserContext, Page } from 'playwright'
import { expect } from '@playwright/test'
import * as path from 'path'
import * as fs from 'fs'

export class CustomWorld extends World {
  browser!: Browser
  context!: BrowserContext
  page!: Page
  baseUrl: string

  /** hooks.ts で収集するコンソールエラーログ */
  consoleErrors: string[] = []
  /** hooks.ts で収集する未捕捉 JavaScript エラー */
  pageErrors: string[] = []

  constructor(options: IWorldOptions) {
    super(options)
    const params = options.parameters as { baseUrl?: string }
    this.baseUrl = params?.baseUrl ?? 'http://localhost:4173'
  }

  /** src/data/ または e2e/fixtures/ からファイルパスを解決する */
  getFixturePath(filename: string): string {
    const fixturePath = path.resolve(process.cwd(), 'e2e/fixtures', filename)
    if (fs.existsSync(fixturePath)) return fixturePath
    return path.resolve(process.cwd(), 'src/data', filename)
  }

  /** ファイルアップロードのヘルパー */
  async uploadFile(selector: string, filename: string): Promise<void> {
    await this.page.locator(selector).setInputFiles(this.getFixturePath(filename))
  }

  /** 要素が表示されるまで待機するヘルパー */
  async waitForElement(selector: string, timeout = 5000): Promise<void> {
    await this.page.locator(selector).waitFor({ state: 'visible', timeout })
  }

  /** ボタンが活性化されるまで待機するヘルパー */
  async waitForEnabled(selector: string, timeout = 5000): Promise<void> {
    await expect(this.page.locator(selector)).toBeEnabled({ timeout })
  }
}

setWorldConstructor(CustomWorld)
