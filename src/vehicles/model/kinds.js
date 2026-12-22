/** What the shader does with a face of a vehicle. */
export const KIND = { paint: 0, trim: 1, glass: 2, head: 3, tail: 4, blinker: 5, plate: 6, inside: 7, driver: 8, chrome: 9, lining: 10 }

/** The movement of a wheel: 1 and the radius, the place of the axle, and x of its middle. Wheels before the middle also steer. */
export const wheelMove = (axle, radius, x) => [1 + radius, axle, x]
