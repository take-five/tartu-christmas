const FADE = 0.35

/** Which clip a person plays, and the clip that is fading out. */
export const createMotion = (clip, time = 0) => ({ clip, time, from: clip, fromTime: time, fade: 1 })

export function play(motion, clip) {
  if (motion.clip === clip) return
  if (motion.fade < 1) {
    // Only two poses can be blended. Going back is fine, a third clip has to wait.
    if (motion.from !== clip) return
    ;[motion.clip, motion.from, motion.time, motion.fromTime] = [motion.from, motion.clip, motion.fromTime, motion.time]
    motion.fade = 1 - motion.fade
    return
  }
  Object.assign(motion, { clip, time: 0, from: motion.clip, fromTime: motion.time, fade: 0 })
}

/** `moved` is the distance on the ground since the last call, divided by the scale of the person. */
export function advance(motion, clips, dt, moved) {
  // Clips that travel are driven by distance, so that feet do not slide.
  const next = (name, time) => {
    const { speed, duration } = clips[name]
    return (time + (speed ? moved / speed : dt)) % duration
  }
  motion.time = next(motion.clip, motion.time)
  motion.fromTime = next(motion.from, motion.fromTime)
  motion.fade = Math.min(1, motion.fade + dt / FADE)
}

/** Two texture rows and the share of the second one. */
export function rows(motion, clips) {
  const at = (name, time) => clips[name].row + (time / clips[name].duration) * clips[name].frames
  return [at(motion.from, motion.fromTime), at(motion.clip, motion.time), motion.fade]
}
