/**
 * What a browser used between two readings. The times belong to the browser alone. The watts of the GPU, the memory
 * and `computerCpuWatts` belong to the whole computer, because the chip does not count them for each program.
 */
export function use(before, after, frames) {
  const seconds = after.seconds - before.seconds
  const watts = (...names) => names.reduce((sum, name) => sum + after[name] - before[name], 0) / seconds
  const pids = Object.keys(after.processes).filter((pid) => before.processes[pid])
  const cpu = (key) => pids.reduce((sum, pid) => sum + after.processes[pid][key] - before.processes[pid][key], 0)
  return {
    fps: frames / seconds,
    gpuMs: ((after.gpuSeconds - before.gpuSeconds) * 1000) / frames,
    cpuMs: (cpu('cpuSeconds') * 1000) / frames,
    gpuWatts: watts('GPU Energy'),
    cpuWatts: cpu('cpuJoules') / seconds,
    memoryWatts: watts('DRAM', 'DCS', 'AMCC'),
    computerCpuWatts: watts('CPU Energy'),
  }
}
