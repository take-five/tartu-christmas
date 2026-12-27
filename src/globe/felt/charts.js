import * as THREE from 'three'

/** Stitches along each side of a chart. The number of stitches around a sleeve or a hat should be a multiple of its repeat. */
export const CHART = 32

/**
 * Charts for knitting with two or three colours, one letter for each stitch: `.` is the first colour, `x` the second and `o` cream.
 * Stars, crosses and lozenges are the old motifs of Estonian mittens and of the sweaters of Kihnu. The rows are drawn from memory and copy no single mitten.
 */
const DRAWN = {
  star: [
    '................',
    '.x.....xx.....x.',
    '.xx....xx....xx.',
    '.xxx...xx...xxx.',
    '.xxxx..xx..xxxx.',
    '..xxxx.xx.xxxx..',
    '...xxxx..xxxx...',
    '.....xx..xx.....',
    'xxxxx......xxxxx',
    '.....xx..xx.....',
    '...xxxx..xxxx...',
    '..xxxx.xx.xxxx..',
    '.xxxx..xx..xxxx.',
    '.xxx...xx...xxx.',
    '.xx....xx....xx.',
    '.x.....xx.....x.',
  ],
  kihnu: ['x...x...', '.x.x.x.x', '..x...x.', '.x.x.x.x', 'x...x...', '........', 'x.x.x.x.', '........'],
  zigzag: ['x......x', 'xx....xx', '.xx..xx.', '..xxxx..', 'o..xx..o', 'oo....oo', '.oo..oo.', '..oooo..'],
  lozenge: ['...xx...', '..xxxx..', '.xx..xx.', 'xx.oo.xx', 'xx.oo.xx', '.xx..xx.', '..xxxx..', '...xx...'],
  stripes: ['xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', '........', '........', '........', '........'],
  thin: ['xxxxxxxx', '........', '........', '........', 'oooooooo', '........', '........', '........'],
  dots: ['........', '..o.....', '........', '........', '........', '......o.', '........', '........'],
  firs: [
    '.......xx.......',
    '......xxxx......',
    '.....xxxxxx.....',
    '.......xx.......',
    '......xxxx......',
    '.....xxxxxx.....',
    '....xxxxxxxx....',
    '......xxxx......',
    '.....xxxxxx.....',
    '....xxxxxxxx....',
    '...xxxxxxxxxx...',
    '.......xx.......',
    '.......xx.......',
    'o..............o',
    '................',
    '...o...oo...o...',
  ],
  hearts: ['..xx.xx.', '.xxxxxxx', '.xxxxxxx', '..xxxxx.', '...xxx..', '....x...', '........', 'o...o...'],
  rose: [
    '......x..x......',
    '...xx.x..x.xx...',
    '..xxxx....xxxx..',
    '.xxoxxx..xxxoxx.',
    '.xxxooxxxxooxxx.',
    '..xxxoxxxxoxxx..',
    'xx..xxxooxxx..xx',
    '....xxoooxxx....',
    '....xxxoooxx....',
    'xx..xxxooxxx..xx',
    '..xxxoxxxxoxxx..',
    '.xxxooxxxxooxxx.',
    '.xxoxxx..xxxoxx.',
    '..xxxx....xxxx..',
    '...xx.x..x.xx...',
    '......x..x......',
  ],
  /** The stripes of a woollen skirt go from the waist to the hem. */
  skirt: ['xxx..o..xxx.oo.x..xxxxx.o.x.o...'],
  slanted: ['xxxx....', 'xxx....x', 'xx....xx', 'x....xxx', '....xxxx', '...xxxx.', '..xxxx..', '.xxxx...'],
  check: ['xxxx....', 'xxxx....', 'xxxx....', 'xxxx....', 'ooooxxxx', 'ooooxxxx', 'ooooxxxx', 'ooooxxxx'],
}

/** The number of each chart. 0 is one colour. */
export const CHARTS = Object.fromEntries(['plain', ...Object.keys(DRAWN)].map((name, i) => [name, i]))

/** All charts as layers of one texture. Red is the share of the second colour, and green that of cream. */
export function chartTexture() {
  const all = [['.'], ...Object.values(DRAWN)]
  const data = new Uint8Array(CHART * CHART * 4 * all.length)
  let at = 0
  for (const rows of all) for (let y = 0; y < CHART; y++) for (let x = 0; x < CHART; x++, at += 4) {
    // The first row of a drawing is the upper one.
    const row = rows[rows.length - 1 - (y % rows.length)]
    const letter = row[x % row.length]
    data.set([letter === 'x' ? 255 : 0, letter === 'o' ? 255 : 0, 0, 255], at)
  }
  const texture = new THREE.DataArrayTexture(data, CHART, CHART, all.length)
  return Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true })
}
