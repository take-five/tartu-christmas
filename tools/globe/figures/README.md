# The felt figures of the snow globe

These scripts model figures of felt and wool in Blender for the page with `?globe`.

- The crowd: `baker.py` (m6, a hedgehog), `townswoman.py` (w7), `otter.py` (m8) and `helper.py` (c8, a päkapikk). The page still sews all other people by the code in `src/globe/felt`. It also sews one of these four when its file is missing.
- The heroes: `students.py` (him and her, the Kissing Students) and `snowman.py`. They have bones of their own, see `src/globe/felt/heroes`.
- `tractor.py`: the wind-up snow tractor. Its bones are in `src/globe/felt/heroes/toyTractor.js`. The city keeps the tractor of `src/tractor`.

Needs Blender 5.2 and `cwebp`. `BLENDER` can name another program file.

    tools/globe/figures/build.sh <work folder> m6 w7 m8 c8 him her snowman

One figure takes about two minutes. The result is in `public/globe/figures`: the mesh with three levels, and one picture.

To see a figure without the bake, use `look`. It takes about 20 seconds. The views are `front`, `quarter`, `side`, `back`, `other`, `face`, `cheek` and `near`. `hat2`, `neck2` and `work` show other clothes.

    node tools/globe/figures/joints.mjs > <joints.json>
    blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> m6 look <picture.png> front face hat2

## How it works

- A figure is a list of pieces, for example a sleeve or a pocket. Each piece is one function from (u, v) to a place. The script samples it finely for the bake and coarsely for the page, so both have the same form.
- `wool.py` has the relief of stitches, ribs, cables and felt. `kit.py` adds single fibres and strips of locks, packs the pieces in one picture and bakes. `parts.py` has the parts that figures share: sleeves, mittens, boots, faces with eyelids, hair of yarn, scarves, ears, pompons and the mug. `shape.py` has the mathematics.
- The crowd has the skeleton and the clips of the real people. `src/globe/felt/figures/builds.js` has the height of the hips, shoulders and head. Build the figure again after a change there.
- The skates of the crowd come from `src/people/gear/skates.js`, because every skater uses them.

## The picture

It has four squares of 1024 pixels, from the top: the colour, the share of the dye, and the two slopes of the relief. A worker of the page turns them into compressed textures (BC3 and BC5), because they need a third of the memory of plain ones. Without these formats the page uses plain textures.

## Copies that look different

A copy costs no material and no draw call of its own. The colours of the clothes that a person has in `people/look.js` choose from two things:

- `slot` of a piece (coat, hat, fur, cloth) has four colours in `dyes` of `builds.js`. The first one must be the colour of the piece in the script. A light first colour gives the other three more choice, because the page multiplies.
- `worn` of a piece is `hat1`, `hat2`, `neck1` and so on. A copy has one hat and one scarf. The mesh has all of them, and the page hides the rest. `work` is only for somebody in an apron, see `hasApron` in `builds.js`.

## Another figure

Write a function `make(fig)`, add it to `MAKERS` and `FRAMES` in `figure.py`, and add its sizes to `builds.js`.
