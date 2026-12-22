import test from 'node:test'
import assert from 'node:assert/strict'
import { violations } from '../src/budget.js'

const atLimit = () => ({
  loadSeconds: 6.5,
  downloadMB: 20,
  gpuMemoryTotalMB: 900,
  consoleErrors: [],
  views: [{ name: 'Market', triangles: 4_000_000, drawCalls: 400, p95Ms: 17.9 }],
  arrival: { triangles: 4_000_000, drawCalls: 400, p95Ms: 20, maxMs: 33 },
  route: { triangles: 4_000_000, drawCalls: 400, p95Ms: 20, maxMs: 33 },
})

test('a report at every limit has no violations', () => {
  assert.deepEqual(violations(atLimit()), [])
})

test('every value over its limit is listed', () => {
  const report = {
    loadSeconds: 6.6,
    downloadMB: 20.1,
    gpuMemoryTotalMB: 901,
    consoleErrors: ['Shader error'],
    views: [atLimit().views[0], { name: 'Ice rink', triangles: 4_000_001, drawCalls: 401, p95Ms: 33.3 }],
    arrival: { ...atLimit().arrival, maxMs: 40 },
    route: { triangles: 4_000_002, drawCalls: 402, p95Ms: 20.1, maxMs: 33.3 },
  }
  assert.deepEqual(violations(report), [
    'loadSeconds is 6.6, the limit is 6.5',
    'downloadMB is 20.1, the limit is 20',
    'gpuMemoryTotalMB is 901, the limit is 900',
    'Ice rink: triangles is 4000001, the limit is 4000000',
    'Ice rink: drawCalls is 401, the limit is 400',
    'Ice rink: p95Ms is 33.3, the limit is 20',
    'arrival of the people: maxMs is 40, the limit is 33',
    'route: triangles is 4000002, the limit is 4000000',
    'route: drawCalls is 402, the limit is 400',
    'route: p95Ms is 20.1, the limit is 20',
    'route: maxMs is 33.3, the limit is 33',
    'console error: Shader error',
  ])
})

test('a value that was not measured is a violation', () => {
  const report = atLimit()
  report.route.p95Ms = NaN
  delete report.downloadMB
  assert.deepEqual(violations(report), ['downloadMB is undefined, the limit is 20', 'route: p95Ms is NaN, the limit is 20'])
})
