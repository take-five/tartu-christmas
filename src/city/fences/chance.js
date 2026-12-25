/** A number from 0 to 1 that is equal in each run, from a place in metres and a number of its own for each use. */
export const chance = (x, z, salt = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453
  return v - Math.floor(v)
}
