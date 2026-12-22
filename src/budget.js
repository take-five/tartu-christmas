const SCENE = {
  triangles: 4_000_000,
  drawCalls: 400,
  // The target is one 60 Hz refresh, 16.7 ms. Vsync jitter alone gave a p95 of
  // 17.9 ms. A dropped frame takes at least 33.3 ms, and 20 ms separates the two.
  p95Ms: 20,
}
const ROUTE = { ...SCENE, maxMs: 33 }
// The download includes the map around all 34 places, which one visitor hardly ever sees. The start alone needs about 17 MB.
const PAGE = { loadSeconds: 6.5, downloadMB: 23, gpuMemoryTotalMB: 900 }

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
