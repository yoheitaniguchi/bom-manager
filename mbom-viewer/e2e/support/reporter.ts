/**
 * E2E テスト終了後に cucumber-html-reporter を使って
 * 拡張 HTML レポートを生成するモジュール。
 *
 * cucumber.config.ts の import リストに登録することで
 * AfterAll フックが自動的に実行される。
 */
import { AfterAll } from '@cucumber/cucumber'
import { createRequire } from 'module'
import * as path from 'path'
import * as fs from 'fs'
import * as os from 'os'

// ESM コンテキストで require を使えるようにする
const require = createRequire(import.meta.url)

AfterAll(function () {
  const jsonPath = path.resolve(process.cwd(), 'e2e/reports/cucumber-report.json')
  if (!fs.existsSync(jsonPath)) return

  // JSON が空または不正な場合はスキップ
  try {
    const raw = fs.readFileSync(jsonPath, 'utf-8').trim()
    if (!raw || raw === 'null') return
    JSON.parse(raw)
  } catch {
    return
  }

  try {
    const reporter = require('cucumber-html-reporter')
    reporter.generate({
      theme: 'bootstrap',
      jsonFile: jsonPath,
      output: path.resolve(process.cwd(), 'e2e/reports/cucumber-report-enhanced.html'),
      reportSuiteAsScenarios: true,
      scenarioTimestamp: true,
      launchReport: false,
      columnLayout: 1,
      // 失敗時スクリーンショットをレポートに埋め込む
      screenshotsDirectory: 'e2e/reports/screenshots/',
      storeScreenshots: true,
      noInlineScreenshots: false,
      // Feature ごとの合格率サマリーを含める
      metadata: {
        'App Name': 'M-BOM ツリービューアー',
        'Test Environment': 'E2E (Playwright + Cucumber)',
        'Node.js': process.version,
        OS: `${os.type()} ${os.release()}`,
        'Executed At': new Date().toLocaleString('ja-JP', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      },
    })
    console.log('\n✅ Enhanced HTML report generated: e2e/reports/cucumber-report-enhanced.html')
  } catch {
    // cucumber-html-reporter が利用できない場合はスキップ
  }
})
