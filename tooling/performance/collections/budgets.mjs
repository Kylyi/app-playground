export const warmups = 2
export const trials = 11

// Compare warmed medians in milliseconds. DOM bounds apply to every sample,
// including warmups, so broken virtualization cannot pass on a faster CPU.
export const budgets = {
  list: {
    records: 10_000,
    selector: '.list-row-item',
    rendered: [5, 40],
    mount: 45,
    update: 12,
  },
  tree: {
    records: 10_100,
    selector: '.tree-node',
    rendered: [5, 40],
    mount: 55,
    update: 15,
  },
  table: {
    records: 10_000,
    selector: '.tr',
    rendered: [5, 40],
    mount: 45,
    update: 25,
  },
  kanban: {
    records: 1000,
    selector: '.kanban__column-content [data-id]',
    rendered: [1000, 1000],
    mount: 45,
    update: 22,
  },
}

export function assess(family, action, samples) {
  const budget = budgets[family]
  const limit = budget[action]
  if (!Number.isFinite(limit) || samples.length !== warmups + trials
    || samples.some(({ ms, rows }) => !Number.isFinite(ms) || ms <= 0 || !Number.isInteger(rows))) {
    throw new Error(`Invalid or incomplete samples for ${family} ${action}`)
  }
  const times = samples.slice(warmups).map(sample => sample.ms).sort((a, b) => a - b)
  const median = times[Math.floor(trials / 2)]
  const p90 = times[Math.ceil(trials * 0.9) - 1]
  const counts = samples.map(sample => sample.rows)
  const minRows = Math.min(...counts)
  const maxRows = Math.max(...counts)
  const [min, max] = budget.rendered
  const failures = []
  if (median > limit) {
    failures.push(`median ${median.toFixed(1)} ms exceeded ${limit} ms`)
  }
  if (minRows < min || maxRows > max) {
    failures.push(`rendered ${minRows}–${maxRows} rows, expected ${min}–${max}`)
  }

  return { median, p90, limit, minRows, maxRows, failures }
}
