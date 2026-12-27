# The felt figures of the snow globe

These scripts model figures of felt and wool in Blender for the page with `?globe`: `baker.py` (m6, a hedgehog), `townswoman.py` (w7), `otter.py` (m8) and `helper.py` (c8, a päkapikk). All other figures are still sewn by the code in `src/globe/felt`. The page also sews one of these four when its file is missing.

Needs Blender 5.2 and `cwebp`. `BLENDER` can name another program file.

    tools/globe/figures/build.sh <work folder> m6 w7 m8 c8

One figure takes about two minutes. The result is in `public/globe/figures`: the mesh with three levels, the colour and the relief.

To see a figure without the bake, use `look`. It takes about 20 seconds. The views are `front`, `quarter`, `side`, `back`, `other`, `face`, `cheek` and `near`.

    node tools/globe/figures/joints.mjs > <joints.json>
    blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> m6 look <picture.png> front face

## How it works

- A figure is a list of pieces, for example a sleeve or a pocket. Each piece is one function from (u, v) to a place. The script samples it finely for the bake and coarsely for the page, so both have the same form.
- `wool.py` has the relief of stitches, ribs, cables and felt. `kit.py` adds single fibres, packs the pieces in one picture and bakes. `parts.py` has the parts that figures share: sleeves, mittens, boots, faces with eyelids, scarves, ears, pompons and the mug. `shape.py` has the mathematics.
- The skeleton and the clips are those of the real people. `src/globe/felt/figures/builds.js` has the height of the hips, shoulders and head. Build the figure again after a change there.
- The alpha of the colour is the share of the dye. The page gives copies of a figure other colours there. `wool` in `builds.js` must be the colour of the dyed piece in the script.
- The skates and their blades come from `src/people/gear/skates.js`, because every skater uses them.

## Another figure

Write a module with `make(fig)`, add it to `MAKERS` and `FRAMES` in `figure.py`, and add its sizes to `builds.js`.
