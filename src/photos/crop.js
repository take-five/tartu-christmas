/** The largest rectangle with this aspect in the middle of a picture, as { x, y, width, height } in whole pixels. `share` is its part of the picture. */
export function middleOf({ width, height }, aspect, share = 1) {
  const high = Math.min(height, width / aspect) * share
  const wide = high * aspect
  return { x: Math.round((width - wide) / 2), y: Math.round((height - high) / 2), width: Math.round(wide), height: Math.round(high) }
}
