/** Chooses a part of a list evenly: with a share of 0.5 every second one. */
export const isIn = (i, share) => Math.floor((i + 1) * share) > Math.floor(i * share)
