const SCENE = {
  triangles: 4_000_000,
  drawCalls: 400,
  // The target is one 60 Hz refresh, 16.7 ms. Vsync jitter alone gave a p95 of
  // 17.9 ms. A dropped frame takes at least 33.3 ms, and 20 ms separates the two.
  p95Ms: 20,
}
const ROUTE = { ...SCENE, maxMs: 33 }
// The download includes the map around all 41 places, which one visitor hardly ever sees. The start alone needs about 17 MB.
const PAGE = { loadSeconds: 6.5, downloadMB: 23, gpuMemoryTotalMB: 900 }

// For `npm run heat`. `cpuMs` is for one picture, and `fps` keeps the page from drawing more often than it needs to.
// `gpuMs` has no limit. The chip runs slower when it has less to do, and then a picture takes longer but needs less power.
const HEAT = {
  'in use': { fps: 61, cpuMs: 9, gpuWatts: 6 },
  'battery saver': { fps: 41, gpuWatts: 2.5 },
  quiet: { fps: 31, gpuWatts: 2.5 },
  'no focus': { fps: 11, gpuWatts: 1 },
}

// The negated comparison also catches a value that is missing or NaN.
const over = (values, limits, prefix = '') =>
  Object.entries(limits)
    .filter(([key, limit]) => !(values[key] <= limit))
    .map(([key, limit]) => `${prefix}${key} is ${values[key]}, the limit is ${limit}`)

/** Lists every value of a measurement report that is over its limit. */
export const violations = (report) => [
  ...over(report, PAGE),
  ...report.views.flatMap((view) => over(view, SCENE, `${view.name}: `)),
  ...over(report.arrival, ROUTE, 'arrival of the people: '),
  ...over(report.route, ROUTE, 'route: '),
  ...report.consoleErrors.map((text) => `console error: ${text}`),
]

/** Lists every value of a heat report that is over its limit. */
export const heatViolations = (report) => report.flatMap((row) => over(row, HEAT[row.state], `${row.place}, ${row.state}: `))
