import { Before, After, setDefaultTimeout } from '@cucumber/cucumber'
import type { ITestCaseHookParameter } from '@cucumber/cucumber'
import { chromium } from 'playwright'
import type { CustomWorld } from './world'
import * as path from 'path'
import * as fs from 'fs'

const DEFAULT_TIMEOUT = 10000

setDefaultTimeout(30000)

// レポートディレクトリを事前に作成
const reportsDir = path.resolve(process.cwd(), 'e2e/reports')
const screenshotsDir = path.resolve(reportsDir, 'screenshots')
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true })
if (!fs.existsSync(screenshotsDir)) fs.mkdirSync(screenshotsDir, { recursive: true })

Before({ timeout: 30000 }, async function (this: CustomWorld) {
  this.browser = await chromium.launch({
    headless: process.env.HEADED !== 'true',
    slowMo: process.env.SLOWMO ? Number(process.env.SLOWMO) : undefined,
  })
  this.context = await this.browser.newContext()
  this.page = await this.context.newPage()
  this.page.setDefaultTimeout(DEFAULT_TIMEOUT)
  this.page.setDefaultNavigationTimeout(30000)

  // コンソールエラーの収集
  // エラーレベルのログをシナリオ失敗時のレポートに含める
  this.consoleErrors = []
  this.page.on('console', (msg) => {
    if (msg.type() === 'error') {
      this.consoleErrors.push(`[console.error] ${msg.text()}`)
    }
  })

  // ページエラー（uncaught JavaScript エラー）の収集
  // テスト失敗の原因特定に役立てる
  this.pageErrors = []
  this.page.on('pageerror', (err) => {
    this.pageErrors.push(`[pageerror] ${err.message}`)
  })

  await this.page.goto(this.baseUrl)
})

After({ timeout: 30000 }, async function (this: CustomWorld, scenario: ITestCaseHookParameter) {
  if (scenario.result?.status === 'FAILED') {
    const scenarioName = scenario.pickle.name
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 100)

    // スクリーンショットを取得してレポートに埋め込む
    const screenshot = await this.page?.screenshot({ fullPage: true })
    if (screenshot) {
      await this.attach(screenshot, 'image/png')
      // ディスクにも保存（cucumber-html-reporter 用）
      const screenshotPath = path.join(screenshotsDir, `${scenarioName}.png`)
      fs.writeFileSync(screenshotPath, screenshot)
    }

    // 収集したコンソールエラーをレポートに添付
    if (this.consoleErrors.length > 0) {
      await this.attach(
        `Console Errors:\n${this.consoleErrors.join('\n')}`,
        'text/plain',
      )
    }

    // 収集したページエラーをレポートに添付
    if (this.pageErrors.length > 0) {
      await this.attach(
        `Page Errors:\n${this.pageErrors.join('\n')}`,
        'text/plain',
      )
    }
  }

  await this.browser?.close()
})
