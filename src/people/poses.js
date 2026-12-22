/** The two bronze students. */
export function embrace(b, him) {
  b.spine.rotation.x = him ? 0.16 : -0.1
  b.head.rotation.set(him ? 0.34 : -0.36, 0, him ? 0.16 : 0.16)
  if (him) {
    b.armL.rotation.set(-0.95, 0, -0.32)
    b.armR.rotation.set(-0.95, 0, 0.32)
    b.foreL.rotation.set(-0.7, 0, -0.75)
    b.foreR.rotation.set(-0.7, 0, 0.75)
  } else {
    b.armL.rotation.set(-1.85, 0, -0.2)
    b.armR.rotation.set(-1.85, 0, 0.2)
    b.foreL.rotation.set(-0.55, 0, -0.7)
    b.foreR.rotation.set(-0.55, 0, 0.7)
    b.thighR.rotation.x = 0.05
    b.shinR.rotation.x = 0.75
  }
}
