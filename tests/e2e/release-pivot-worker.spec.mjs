import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { Linter } from 'eslint'
import globals from 'globals'
import { build } from 'vite'
import { allowDiagnostic, assertRendererDiagnostics } from './renderer-diagnostics.mjs'

assertRendererDiagnostics(test)

const PAGE = '/cs-CZ/release-pivot-worker'
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const WORKER_ENTRY = `${ROOT}packages/UI/app/components/Pivot/workers/pivot-transform.worker.ts`

/**
 * Bundles the Pivot worker the way a production build does: Vite applies
 * `worker.plugins` to worker bundles, and Nuxt registers none, so the unimport
 * transform never runs and every auto-imported name stays a free global.
 * `nuxt dev` transforms the worker like app code, which hides the difference.
 */
async function bundlePivotWorker() {
  const output = await build({
    configFile: false,
    envFile: false,
    root: ROOT,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: { tsconfigPaths: true },
    build: {
      write: false,
      minify: false,
      lib: { entry: WORKER_ENTRY, formats: ['iife'], name: 'PivotTransformWorker' },
    },
  })

  return (Array.isArray(output) ? output[0] : output).output[0].code
}

let workerCode

test.beforeAll(async () => {
  workerCode = await bundlePivotWorker()
})

test('Pivot worker bundle references no globals a worker lacks', () => {
  const linter = new Linter({ configType: 'flat' })
  const messages = linter.verify(workerCode, [{
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.es2025,
        ...globals.worker,
        // lodash-es probes Node's `global`, `exports` and `module` behind `typeof` checks
        global: 'readonly',
        exports: 'readonly',
        module: 'readonly',
      },
    },
    rules: { 'no-undef': ['error', { typeof: true }] },
  }])

  expect(messages.map(message => message.message)).toEqual([])
})

test('Pivot worker bundle leaves out the Utilities config', () => {
  // An app's `utilities-config.ts` may call autoimports (`extendUtilitiesConfig`)
  // at module scope; bundled into the worker it throws before the worker answers.
  // The main thread resolves the data types and sends them with each job instead.
  expect(workerCode).not.toContain('dataTypeExtend')
  expect(workerCode).not.toContain('extendUtilitiesConfig')
})

test('Pivot worker bundle without auto-imports aggregates, groups dates and filters', async ({ page }) => {
  await page.goto(PAGE)
  await expect(page.getByTestId('release-pivot-worker')).toHaveAttribute('data-ready', 'true')

  const results = await page.evaluate(async code => {
    const teams = ['Alpha', 'Beta', 'Gamma', 'Delta']
    const days = ['2026-01-01T09:30:00', '2026-01-02T18:45:00', '2026-01-03T00:15:00']
    const data = Array.from({ length: 24 }, (_, id) => ({
      id,
      team: teams[id % teams.length],
      day: days[id % days.length],
      amount: id + 1,
    }))
    const team = { field: 'team', dataType: 'string' }
    const day = { field: 'day', dataType: 'date', _label: 'Day' }
    const amount = (summaryType, index) => ({
      measureId: `amount:${index}`,
      field: 'amount',
      dataType: 'number',
      summaryType,
      _label: summaryType,
    })
    const base = {
      rows: [team],
      columns: [day],
      values: [amount('SUM', 0), amount('COUNT', 1), amount('AVERAGE', 2), amount('MEDIAN', 3)],
      locale: 'cs-CZ',
      grandTotalLabel: 'Total',
    }
    const cases = {
      values: base,
      dateRows: { ...base, rows: [{ ...day }], columns: [] },
      textFilter: { ...base, filters: [{ field: 'team', dataType: 'string', comparator: 'not.eq', filterValue: 'Delta' }] },
      dateFilter: { ...base, filters: [{ field: 'day', dataType: 'date', comparator: 'gte', filterValue: '2026-01-02' }] },
      dateEqualFilter: { ...base, filters: [{ field: 'day', dataType: 'date', comparator: 'eq', filterValue: '2026-01-02' }] },
      numberFilter: { ...base, filters: [{ field: 'amount', dataType: 'number', comparator: 'gt', filterValue: 20 }] },
      // Cyrillic input only matches after the Utilities transliteration runs
      transliteratedFilter: {
        ...base,
        transliterate: true,
        filters: [{ field: 'team', dataType: 'string', comparator: 'cs', filterValue: 'алп' }],
      },
    }
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    const worker = new Worker(url)
    const pending = new Map()

    worker.onmessage = event => {
      pending.get(event.data.jobId)?.(event.data)
      pending.delete(event.data.jobId)
    }
    worker.postMessage({ type: 'SET_DATA', dataVersion: 1, data })

    const output = {}
    let jobId = 0

    try {
      for (const [name, payload] of Object.entries(cases)) {
        jobId++
        const response = await new Promise(resolve => {
          pending.set(jobId, resolve)
          worker.postMessage({ type: 'TRANSFORM', jobId, dataVersion: 1, payload })
        })
        const result = response.result

        if (response.type !== 'SUCCESS') {
          output[name] = { type: response.type, message: response.message }
          continue
        }

        // The grand total row's aggregates in measure order: under the grand total
        // columns, or under the measures themselves when there is no column field
        const grandTotal = result.data.find(item => item.rowItem.kind === 'grandTotal')
        const hasColumns = result.valueColumns.some(column => column.isGrandTotal)
        const totals = result.valueColumns
          .map((column, index) => !hasColumns || column.isGrandTotal ? grandTotal?.valueItem.values?.[index] : undefined)
          .filter(value => value !== undefined)

        output[name] = {
          type: response.type,
          rows: result.data
            .filter(item => item.rowItem.kind === 'data')
            .map(item => item.groupPath.join('/')),
          columns: result.columnTree.map(node => node.key),
          totals,
        }
      }
    } finally {
      worker.terminate()
      URL.revokeObjectURL(url)
    }

    return {
      output,
      dayKeys: days.map(value => String(new Date(`${value.slice(0, 10)}T00:00:00`).getTime())),
    }
  }, workerCode)

  const [jan1, jan2, jan3] = results.dayKeys

  // Totals are SUM, COUNT, AVERAGE and MEDIAN of amount = id + 1 over the remaining source rows
  expect(results.output).toEqual({
    // amounts 1-24
    values: {
      type: 'SUCCESS',
      rows: ['Alpha', 'Beta', 'Delta', 'Gamma'],
      columns: [jan1, jan2, jan3],
      totals: [300, 24, 12.5, 12.5],
    },
    dateRows: { type: 'SUCCESS', rows: [jan1, jan2, jan3], columns: [], totals: [300, 24, 12.5, 12.5] },
    // Delta holds amounts 4, 8, …, 24
    textFilter: {
      type: 'SUCCESS',
      rows: ['Alpha', 'Beta', 'Gamma'],
      columns: [jan1, jan2, jan3],
      totals: [216, 18, 12, 12],
    },
    // 1 January holds amounts 1, 4, …, 22
    dateFilter: {
      type: 'SUCCESS',
      rows: ['Alpha', 'Beta', 'Delta', 'Gamma'],
      columns: [jan2, jan3],
      totals: [208, 16, 13, 13],
    },
    // 2 January holds amounts 2, 5, …, 23
    dateEqualFilter: {
      type: 'SUCCESS',
      rows: ['Alpha', 'Beta', 'Delta', 'Gamma'],
      columns: [jan2],
      totals: [100, 8, 12.5, 12.5],
    },
    // ids 20-23 remain: Alpha (21), Beta (22), Gamma (23), Delta (24)
    numberFilter: {
      type: 'SUCCESS',
      rows: ['Alpha', 'Beta', 'Delta', 'Gamma'],
      columns: [jan1, jan2, jan3],
      totals: [90, 4, 22.5, 22.5],
    },
    // Alpha holds amounts 1, 5, …, 21
    transliteratedFilter: {
      type: 'SUCCESS',
      rows: ['Alpha'],
      columns: [jan1, jan2, jan3],
      totals: [66, 6, 11, 11],
    },
  })
})

test.describe('in a zone east of UTC', () => {
  test.use({ timezoneId: 'Europe/Prague' })

  test('Pivot worker filters and groups dates near midnight with the settings the main thread sends', async ({ page }) => {
    await page.goto(PAGE)
    await expect(page.getByTestId('release-pivot-worker')).toHaveAttribute('data-ready', 'true')

    const output = await page.evaluate(async code => {
      // 23:30 UTC on 1 January is 00:30 on 2 January in Prague
      const data = [{ id: 0, team: 'Alpha', day: '2026-01-01T23:30:00.000Z', amount: 1 }]
      const base = {
        rows: [{ field: 'team', dataType: 'string' }],
        columns: [{ field: 'day', dataType: 'shipDate', _label: 'Day' }],
        values: [{ measureId: 'amount:0', field: 'amount', dataType: 'number', summaryType: 'SUM', _label: 'SUM' }],
        grandTotalLabel: 'Total',
      }
      const dateEqual = [{ field: 'day', dataType: 'date', comparator: 'eq', filterValue: '2026-01-02' }]
      const types = { dateTypes: ['date', 'dateSimple', 'shipDate', 'shipDateSimple'], numberTypes: ['number'] }
      const cases = {
        localFilter: { ...base, filters: dateEqual, useUtc: false, groupKeys: types },
        utcFilter: { ...base, filters: dateEqual, useUtc: true, groupKeys: types },
        // An app-extended date type groups by day only with the types the main thread sent
        localGroup: { ...base, groupKeys: types },
        utcGroup: { ...base, groupKeys: { ...types, timeZone: 'UTC' } },
        withoutTypes: base,
      }
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      const worker = new Worker(url)
      const pending = new Map()
      const results = {}

      worker.onmessage = event => {
        pending.get(event.data.jobId)?.(event.data)
        pending.delete(event.data.jobId)
      }
      worker.postMessage({ type: 'SET_DATA', dataVersion: 1, data })

      try {
        let jobId = 0

        for (const [name, payload] of Object.entries(cases)) {
          jobId++
          const response = await new Promise(resolve => {
            pending.set(jobId, resolve)
            worker.postMessage({ type: 'TRANSFORM', jobId, dataVersion: 1, payload })
          })

          results[name] = response.type === 'SUCCESS'
            ? response.result.columnTree.map(node => node.key)
            : response.message
        }
      } finally {
        worker.terminate()
        URL.revokeObjectURL(url)
      }

      return results
    }, workerCode)

    const pragueJan2 = String(Date.parse('2026-01-01T23:00:00.000Z'))
    const utcJan1 = String(Date.parse('2026-01-01T00:00:00.000Z'))

    expect(output).toEqual({
      // Without useUtc the row is on 2 January, as on the main thread; with it, on 1 January
      localFilter: [pragueJan2],
      utcFilter: [],
      localGroup: [pragueJan2],
      utcGroup: [utcJan1],
      withoutTypes: ['2026-01-01T23:30:00.000Z'],
    })
  })
})

test('Pivot transforms on the main thread when its worker fails to load', async ({ page }) => {
  // The Pivot worker gets a script that throws while it evaluates, as a production
  // bundle did when it inlined an app config calling an autoimport
  await page.addInitScript(() => {
    const NativeWorker = window.Worker
    window.__pivotWorkerMessages = []
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        const isPivot = String(url).includes('pivot-transform.worker')
        const script = 'throw new ReferenceError("extendUtilitiesConfig is not defined")'

        super(isPivot ? URL.createObjectURL(new Blob([script], { type: 'text/javascript' })) : url, options)
        this.addEventListener('message', event => {
          if (isPivot) {
            window.__pivotWorkerMessages.push(`in:${event.data?.type}`)
          }
        })
      }
    }
  })
  allowDiagnostic(/extendUtilitiesConfig is not defined/, 'the test makes the Pivot worker throw while it loads')

  await page.goto(PAGE)
  const example = page.getByTestId('release-pivot-worker')
  const pivot = page.getByTestId('release-worker-pivot')
  await expect(example).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Show release Pivot', exact: true }).click()

  const headers = pivot.locator('.pivot-value-header-cell')
  const grandTotal = pivot.locator('.pivot-content__values .content-row').last()

  await expect(headers).toContainText(['01.01.2026', '02.01.2026', '03.01.2026'])
  await expect(grandTotal).toHaveText(/^\s*500\s*500\s*500\s*1\s500\s*$/)
  await expect(pivot.locator('.pivot-empty')).toHaveCount(0)

  // Later transforms stay on the main thread
  await page.getByRole('button', { name: 'Replace release Pivot data', exact: true }).click()
  await expect(example).toHaveAttribute('data-revision', '1')
  await expect(grandTotal).toHaveText(/^\s*1\s000\s*1\s000\s*1\s000\s*3\s000\s*$/)
  // The broken worker never answered: the main thread produced both results
  expect(await page.evaluate(() => window.__pivotWorkerMessages)).toEqual([])
})

test('Pivot runs filtered date transforms in its worker on mount and after data replacement', async ({ page }) => {
  // Playwright does not report this module worker, so the constructor records it
  await page.addInitScript(() => {
    const NativeWorker = window.Worker
    window.__pivotWorkerUrls = []
    // Requests posted to the Pivot worker and its answers, so a transform that
    // silently ran on the main thread instead shows up as a missing SUCCESS
    window.__pivotWorkerMessages = []
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        super(url, options)
        window.__pivotWorkerUrls.push(String(url))
        this.isPivot = String(url).includes('pivot-transform.worker')
        this.addEventListener('message', event => {
          if (this.isPivot) {
            window.__pivotWorkerMessages.push(`in:${event.data?.type}`)
          }
        })
      }

      postMessage(message, ...rest) {
        if (this.isPivot) {
          window.__pivotWorkerMessages.push(`out:${message?.type}`)
        }

        return super.postMessage(message, ...rest)
      }
    }
  })

  await page.goto(PAGE)
  const example = page.getByTestId('release-pivot-worker')
  const pivot = page.getByTestId('release-worker-pivot')
  await expect(example).toHaveAttribute('data-ready', 'true')
  await expect(page.getByRole('link', { name: 'Pivot · worker s datem a filtrem', exact: true }))
    .toHaveAttribute('href', PAGE)
  await page.getByRole('button', { name: 'Show release Pivot', exact: true }).click()

  const headers = pivot.locator('.pivot-value-header-cell')
  const rowLabels = pivot.locator('.pivot-content__rows .content-row')
  const grandTotal = pivot.locator('.pivot-content__values .content-row').last()
  const workerUrls = () => page.evaluate(() => window.__pivotWorkerUrls)
  const workerMessages = async type => {
    const messages = await page.evaluate(() => window.__pivotWorkerMessages)

    return messages.filter(message => message === type).length
  }

  await expect(headers).toContainText(['01.01.2026', '02.01.2026', '03.01.2026'])
  await expect(rowLabels).toContainText(['Alpha', 'Beta', 'Gamma'])
  await expect(pivot.locator('.pivot-content')).not.toContainText('Delta')
  await expect(grandTotal).toHaveText(/^\s*500\s*500\s*500\s*1\s500\s*$/)
  expect((await workerUrls()).filter(url => url.includes('pivot-transform.worker'))).toHaveLength(1)
  expect(await workerMessages('out:TRANSFORM')).toBe(1)
  expect(await workerMessages('in:SUCCESS')).toBe(1)

  await page.getByRole('button', { name: 'Replace release Pivot data', exact: true }).click()
  await expect(example).toHaveAttribute('data-revision', '1')

  await expect(grandTotal).toHaveText(/^\s*1\s000\s*1\s000\s*1\s000\s*3\s000\s*$/)
  await expect(headers).toContainText(['01.01.2026', '02.01.2026', '03.01.2026'])
  await expect(rowLabels).toContainText(['Alpha', 'Beta', 'Gamma'])
  await expect(pivot.locator('.pivot-content')).not.toContainText('Delta')
  // The replacement reused the same worker and was answered by it
  expect(await workerMessages('out:TRANSFORM')).toBe(2)
  expect(await workerMessages('in:SUCCESS')).toBe(2)
  expect(await workerMessages('in:ERROR')).toBe(0)
  expect((await workerUrls()).filter(url => url.includes('pivot-transform.worker'))).toHaveLength(1)
})
