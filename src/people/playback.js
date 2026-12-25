/** Seconds of a change between a step and a stand, and between two ways to stand. */
const [FADE, CALM] = [0.4, 0.9]

/** Which clip a person plays, and the clip that is fading out. */
export const createMotion = (clip, time = 0) => ({ clip, time, from: clip, fromTime: time, fade: 1, over: FADE })

/** `isCalm` is for a change from one way to stand or sit to another, which takes longer. `time` is the place in the new clip where it starts. */
export function play(motion, clip, { time = 0, isCalm = false } = {}) {
  if (motion.clip === clip) return
  if (motion.fade < 1) {
    // Only two poses can be blended. Going back is fine, a third clip has to wait.
    if (motion.from !== clip) return
    ;[motion.clip, motion.from, motion.time, motion.fromTime] = [motion.from, motion.clip, motion.fromTime, motion.time]
    motion.fade = 1 - motion.fade
    return
  }
  Object.assign(motion, { clip, time, from: motion.clip, fromTime: motion.time, fade: 0, over: isCalm ? CALM : FADE })
}

/** `moved` is the distance on the ground since the last call, divided by the scale of the person. */
export function advance(motion, clips, dt, moved) {
  const { over = FADE } = motion
  // Clips that travel are driven by distance, so that feet do not slide.
  const next = (name, time) => {
    const { speed, duration } = clips[name]
    return (time + (speed ? moved / speed : dt)) % duration
  }
  // Who stops brings the foot that is behind beside the other one. The feet are together at the start and in the middle of each walk.
  const closes = motion.fade < 1 && clips[motion.from].speed && !clips[motion.clip].speed
  const left = (1 - motion.fade) * over
  const half = clips[motion.from].duration / 2
  const rest = half - (motion.fromTime % half)
  motion.time = next(motion.clip, motion.time)
  motion.fromTime = closes && rest < half * 0.95 ? (motion.fromTime + Math.min(rest, (rest * dt) / Math.max(left, dt))) % (half * 2) : next(motion.from, motion.fromTime)
  motion.fade = Math.min(1, motion.fade + dt / over)
}

const soft = (share) => share * share * (3 - 2 * share)

/** Two texture rows and the share of the second one. */
export function rows(motion, clips) {
  const at = (name, time) => clips[name].row + (time / clips[name].duration) * clips[name].frames
  return [at(motion.from, motion.fromTime), at(motion.clip, motion.time), soft(motion.fade)]
}
