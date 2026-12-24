export const NEAR = 40
/** Fog leaves less than 2% of a tree visible at this distance. */
export const FAR = 384

/** 0 near, 1 far, 2 far with flat branches, 3 with only the thick ones, and -1 for a tree that is not drawn. */
export const levelAt = (distance, { flat = Infinity, sparse = Infinity, far = FAR } = {}) => (distance < NEAR ? 0 : distance >= far ? -1 : distance < flat ? 1 : distance < sparse ? 2 : 3)

/** GLSL: 1 when a near tree must have the shape of a far tree, which is just before the switch. */
export const FAR_SHARE = (matrix) => `smoothstep( ${(NEAR * 0.6).toFixed(1)}, ${NEAR.toFixed(1)}, distance( cameraPosition, ${matrix}[ 3 ].xyz ) )`
