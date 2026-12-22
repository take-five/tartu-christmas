import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { use } from './use.mjs'

const run = (program, ...options) => execFileSync(program, options, { encoding: 'utf8', maxBuffer: 1e8 })

/** The process ids of a program and of all its children. A browser draws and runs scripts in several processes. */
function processTree(root) {
  const rows = run('ps', '-axo', 'pid=,ppid=').trim().split('\n').map((line) => line.trim().split(/\s+/))
  const found = new Set([String(root)])
  for (let size = 0; size !== found.size;) {
    size = found.size
    for (const [pid, parent] of rows) if (found.has(parent)) found.add(pid)
  }
  return found
}

/** The driver adds up the GPU time of each program. */
function gpuSeconds(pids) {
  let total = 0
  for (const client of run('ioreg', '-rc', 'AGXDeviceUserClient', '-w', '0').split('+-o ')) {
    const pid = /"IOUserClientCreator" = "pid (\d+)/.exec(client)?.[1]
    if (pids.has(pid)) for (const [, ns] of client.matchAll(/"accumulatedGPUTime"=(\d+)/g)) total += Number(ns) / 1e9
  }
  return total
}

/** Measures the energy and time of a browser on a Mac with an Apple chip. */
export class Meter {
  constructor(rootPid) {
    this.rootPid = rootPid
    this.counters = join(mkdtempSync(join(tmpdir(), 'heat-')), 'counters')
    run('clang', '-O2', '-framework', 'CoreFoundation', '-lIOReport', fileURLToPath(new URL('counters.c', import.meta.url)), '-o', this.counters)
  }

  read(pids) {
    return { ...JSON.parse(run(this.counters, ...pids)), gpuSeconds: gpuSeconds(pids) }
  }

  /** `frames()` tells how many frames the page has drawn. */
  async measure(seconds, frames) {
    const pids = processTree(this.rootPid)
    const [first, before] = [await frames(), this.read(pids)]
    await new Promise((done) => setTimeout(done, seconds * 1000))
    const [last, after] = [await frames(), this.read(pids)]
    return use(before, after, last - first)
  }
}
