# Describe a street

One file `data/streets/<name>.json` describes the space between the houses of one street or square: paving, swept parts, hedges, lamps and street furniture. `src/city/streets/` draws it.
A street can lie anywhere in the city. `gone`, `leafy` and `cleared` work in the detailed centre only.
A street without a file keeps the paving that `src/city/surfaces.js` takes from the map, and lamp posts at equal distances.

## Steps

1. Collect evidence. Prefer the newest photo, and note its date.
   - Plan: the orthophoto of Maa- ja Ruumiamet, and paving areas, stands and bins of OpenStreetMap.
   - Pattern, order of the strips and kinds of lamps: street photos of Mapillary and Wikimedia Commons.
2. Write the file. Start with the paving and the swept parts, because a walking player sees them most. Lamps come next, then hedges, then small things.
3. Check and pack. The command names each impossible value and writes `public/streets.json` only when all files are possible:

       node tools/streets/pack.mjs

4. Compare with the photos. The picture `street.jpg` has each photo beside the page:

       node tools/fronts/compare.mjs <output folder> street=<camera.json>,<camera.json>

   A Mapillary position can be wrong by 5 m. If the camera stands in a wall, use another photo.
5. Things and hedges are obstacles. Run the data steps after a change of them, in this order, with the map file `town.json`:

       node tools/town/traffic.mjs <map>
       node tools/town/parkCars.mjs <map>
       node tools/town/barriers.mjs <map>
       node tools/build-paths.mjs
       node tools/town/markings.mjs <map>

6. Run `node --test 'test/streets/*.test.js'` and `npm test`. Add a way along the new street to the walk test. Commit the file with `public/streets.json` and the changed data.

## Measures

- A place is `[x, z]` on the map in metres. `x` grows to the east and `z` to the south.
- `lines` has the lines of the street by name. Take the points of the street from `public/city.json`.
- `from` and `to` are metres to the right of a line, for a person who walks along it. A place on the left is below 0.
- `facing` is a compass direction in degrees: 0 is north, and 90 is east.

## Fields

`src/city/streets/format.js` has the full list. A field with `!` there is required.

- `paving`: strips and areas. A later entry lies over an earlier one. An entry has a `kind` and one of these:
  - `line`, `from` and `to` for a strip beside a line. A narrow strip is good for a drain or a border.
  - `corners` for an area with four corners. The rows of stones lie across the way from the first side (last and first corner) to the opposite side.
    Both ends are drawn at a right angle to the way. Let a slanted end reach under the next area, and put that area later in the list.
- `kind` of paving: `brown`, `red`, `rose` and `grey` pavers in rows across the street, `herringbone`, `orange` (the path of Küüni), `setts`, `flags` (large slabs), `slabs` (grey slabs with brown lines), `oldPath` (large red and grey stones), `cobbles`, `granite` (a light border), `drain`, `greenRubber` and `blueRubber` (the soft ground of a playground), and `asphalt`. `src/city/streets/kinds.js` has their colours and sizes. Add a kind there when a photo shows another one.
- `swept`: strips where people walk and the snow is gone. `bare` is the share without snow. Leave some snow at the feet of the houses.
- `lampsKnown`: outlines where the file has all lamps. The page adds no lamp post of its own there. Lamps on a wall belong into `data/fronts`.
- `hedges`: `line` and `height`, and a `colour` for an evergreen one. A hedge has a gap where a mapped path crosses it.
- `fences`: `line`, `height` and `material`. `boards` and `planks` are a closed fence of upright or flat boards, `mesh` is wire on posts, `rods` are thin iron bars, and `panel` is a closed wall of sheets or concrete. `bars` and `wood` have a full box for each bar or board. They cost about four times more, so use them in the centre only. Each material can have a `colour`. With `gate: true` the fence is one gate between two higher posts. A fence has a gap where a mapped way crosses it. `tools/town/barriers.mjs` leaves out a fence of the map within 1.6 m of a described one.
- `walls`: a plastered wall with one level top, between two places. `arches` are holes with iron bars, `piers` stand out a little, and `gate` is a gate of boards. With `arch: true` the gate has a round top above its height `h`, and the wall goes on above it. Every `x` is in metres from the first place, and `y` and all heights are above the lowest ground beside the wall.
- `gone`: a place `at` on each wall or fence of the map that newer photos no longer show.
- `trees`: more trees than the map has, each with `height` and `crown` in metres, and `conifer` for a spruce. The page moves a trunk off a path.
- `lamps`: lamps on posts. `kind` is `park`, `mast` or `lantern`, and a `mast` has its arm to `facing`.
- `leafy`: trees that the map has as spruces, and that have leaves on photos.
- `cleared`: outlines in which the trees and benches of the map are gone, because photos no longer show them.
- `things`: each has a `kind` and a place `at`. The list is in `src/city/streets/things.js`. A `bicycleStand` has `count` hoops, and `at` is the middle of the row. It faces the wall or away from it. A `cableLamp` hangs in the middle between the walls at `at` and `to`, at the height `y`. A `chainPost` has a chain to the next post at `to`, and `base` is the height of the wall below it. A `roadSign` has the names of its plates in `sign`. A `bush`, a `thuja`, a `willow` and a `boulder` have their height in `size`. A `cabinet` can have a `size` and a `colour`. A `groundText` and a `letterRack` have their letters in `text`. A `terraceScreen` has its upright bands in `colours`.

Steps at a door belong to the door in `data/fronts`. Mapped benches, walls and fences are already on the page.
Add a bench only where a photo or the map shows one. Leave out furniture that is there only in summer, such as terraces.

## Sources

Name each photo in `sources` with its link, date, author and licence. Put `"source": "<name>"` on each entry, and `"source": "guess"` where no photo shows it. Photos themselves don't belong in the project.

## Good enough

The order of the strips, their colours and their widths within 0.5 m. Things within 1 m, or within 3 m when the only source is one photo with a wrong position. Stop after three rounds.
