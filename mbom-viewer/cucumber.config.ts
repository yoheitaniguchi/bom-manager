export default {
  paths: ['e2e/features/**/*.feature'],
  import: [
    'e2e/support/world.ts',
    'e2e/support/hooks.ts',
    'e2e/support/reporter.ts',
    'e2e/steps/**/*.ts',
  ],
  format: [
    'progress-bar',
    'html:e2e/reports/cucumber-report.html',
    'json:e2e/reports/cucumber-report.json',
    '@cucumber/pretty-formatter',
  ],
  formatOptions: {
    snippetInterface: 'async-await',
  },
  worldParameters: {
    baseUrl: 'http://localhost:4173',
  },
  timeout: 30000,
  // ネットワーク遅延等によるフレーキーなシナリオを最大 2 回リトライする
  retry: 2,
}
