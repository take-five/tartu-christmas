/** The height of the arch above an opening: half of the width when `arch` is true, or the number in `arch`. */
export const riseOf = ({ arch, w }) => (arch === true ? w / 2 : arch || 0)
/** The highest point of an opening. */
export const crownOf = (o) => o.y + o.h + riseOf(o)
