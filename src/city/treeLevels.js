export const NEAR = 40
/** Fog leaves less than 2% of a tree visible at this distance. */
export const FAR = 384

export const levelAt = (distance) => (distance < NEAR ? 0 : distance < FAR ? 1 : -1)

/** GLSL: 1 when a near tree must have the shape of a far tree, which is just before the switch. */
export const FAR_SHARE = (matrix) => `smoothstep( ${(NEAR * 0.6).toFixed(1)}, ${NEAR.toFixed(1)}, distance( cameraPosition, ${matrix}[ 3 ].xyz ) )`
