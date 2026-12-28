# The felt figures of the snow globe

These scripts model figures of felt and wool in Blender for the page with `?globe`.

- The crowd: `hedgehog.py`, `townswoman.py`, `otter.py`, `helper.py` (a päkapikk), `bear.py`, `owl.py`, `fox.py`, `student.py` and `townsman.py`. They play all 32 people of `public/people/manifest.json`. `src/globe/felt/figures/casting.js` says who plays whom. A child is a smaller copy, and the shader gives it a larger head.
- The heroes: `students.py` (him and her, the Kissing Students) and `snowman.py`. They have bones of their own, see `src/globe/felt/heroes`.
- `angel.py` and `devil.py`: the two on the bridges of Toome hill. Their bones are in `src/globe/places/bones.js`.
- `squirrel.py` and `monk.py`: the thief of the glass balls and the ghost in the ruins. Their bones are in `src/globe/path/scenes/bones.js`.
- `ginger.py`, `mouse.py` and `porch.py`: a gingerbread man, a mouse with four hats and four instruments, and the porch in which the bear is stuck. The hats, the instruments and a shelf stand beside the mouse in the file, and each has its own bone, so four mice share one picture. Their bones are in `src/globe/path/scenes/bones.js`, and `src/globe/path/toys` moves them.
- `fish.py`: four knitted fish in one model. `src/globe/path/Fish.js` takes it apart, and its bones are only the middles of the fish.
- `tractor.py`: the wind-up snow tractor. Its bones are in `src/globe/felt/heroes/toyTractor.js`. The city keeps the tractor of `src/tractor`.
- `pony.py` and `coach.py`: the horse carriage as a toy. Both move on the bones of `src/carriage/model/Rig.js`, and `src/globe/felt/heroes/carriage/bones.js` has their places in the models. The reins and the shafts are in `pony.py`. The city keeps the horse and the carriage of `src/carriage`.
- `gifts.py`: two piles of presents and a small fir. They stand beside each other in one file, and `src/globe/felt/things/Copies.js` draws copies of each one. Their places in the file are in `src/globe/felt/things/rest.js`.
- `bell.py`, `sledges.py` and `square.py`: the bells with their rope and one half of the frame, all sledges with a metre of cord, and a glass ball, a bench, a mug and a teapot. `Copies.js` draws them too, and its `put()` moves a copy. `src/globe/felt/things/Bell.js` and `Sledges.js` do this for each frame. A model that is too large for the box of a figure has a smaller size in the file, and `rest.js` has the factor.
- `booth.py`: a booth of the market in half its size, and four boards with goods. `src/globe/felt/things/place.js` puts the boards on the counter and on the shelf, and `src/globe/square/plan.js` chooses the goods and the colours of each booth.
- `leaning.py`: the face of the Leaning House in half its size. Its bones are in `src/globe/places/bones.js`, and `src/globe/places/house.js` moves it.

Needs Blender 5.2 and `cwebp`. `BLENDER` can name another program file.

    tools/globe/figures/build.sh <work folder> hedgehog owl him

One figure takes about two minutes. The result is in `public/globe/figures`: the mesh with three levels, and one picture.

To see a figure without the bake, use `look`. It takes about 20 seconds. The views are `front`, `quarter`, `side`, `back`, `other`, `face`, `cheek` and `near`. `hat2`, `neck2` and `work` show other clothes.

    node tools/globe/figures/joints.mjs > <joints.json>
    blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> hedgehog look <picture.png> front face hat2

## How it works

- A figure is a list of pieces, for example a sleeve or a pocket. Each piece is one function from (u, v) to a place. The script samples it finely for the bake and coarsely for the page, so both have the same form.
- `wool.py` has the relief of stitches, ribs, cables and felt. `kit.py` adds single fibres and strips of locks, packs the pieces in one picture and bakes. `parts.py` has the parts that figures share: sleeves, mittens, boots, `animal_head` with fur and glass eyes, `doll_head` with beads and a mouth of thread, hair of yarn, scarves, ears, pompons and the mug. `shape.py` has the mathematics.
- The crowd has the skeleton and the clips of the real people. `src/globe/felt/figures/builds.js` has the height of the hips, shoulders and head. Build the figure again after a change there.
- Figures with the same `build` and the same recording in `builds.js` share one texture of poses, which has the size of about 3.4 MB for the clips of the men. A figure with a new `build` costs one more. People with the same figure and the same recording are drawn together.
- If a file of a figure is missing, for example because an ad blocker refuses it, another figure takes its place.
- The skates of the crowd come from `src/people/gear/skates.js`, because every skater uses them.

## The picture

It has four squares of 1024 pixels, from the top: the colour, the share of the dye, and the two slopes of the relief. A worker of the page turns them into compressed textures (BC3 and BC5), because they need a third of the memory of plain ones. Without these formats the page uses plain textures.

The shadow in the colour is only that between threads. `bounced()` in `export.py` adds the light that white wool sends on, because white felt was grey without it.

`cards()` puts small triangles with fibres on fur and on long felt, on the nearest level only. The shader shows those along the outline.

## Copies that look different

A copy costs no material and no draw call of its own. The colours of the clothes that a person has in `people/look.js` choose from two things:

- `slot` of a piece (coat, hat, fur, cloth) has four colours in `dyes` of `builds.js`. The first one must be the colour of the piece in the script. A light first colour gives the other three more choice, because the page multiplies. White becomes brown in this way. A piece with `dye='dark'` therefore keeps its light parts, for example the cheeks of the fox. For fur the first colour is only a measure: a neutral grey, and a lighter one makes the fur lighter.
- `worn` of a piece is `hat1`, `hat2`, `neck1` and so on. A copy has one hat and one scarf. The mesh has all of them, and the page hides the rest. `work` is only for somebody in an apron, see `hasApron` in `builds.js`, and `free` only for somebody without one who does not sit on a seat with a back. A tail is `free`, because it goes through the back.

## Another figure

Write a function `make(fig)`, add it to `MAKERS` and `FRAMES` in `figure.py`, add its sizes and dyes to `builds.js`, and give it people in `casting.js`. Take a `build` that exists if possible.
