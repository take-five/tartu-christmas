# Build the people

These scripts make the files in `public/people/`: 32 people, their motions, and one sheet with the pictures of all clothes.
They take bodies, faces and motions from Microsoft Rocketbox and coats from Sketchfab models, and make hats, scarves, bags and cups.

Santa, the folk dress, the wedding clothes and the things in hands are not in these files. The page makes them, see "Special clothes" below.

## Steps

You need Blender 5.2 in `/Applications`, or its path in `BLENDER`, and Node. The sources stay outside git, in a work folder.
`reference/work/people` in the main copy of the repository has the sources of six people.

1. Install the packages of this folder:

       npm ci --ignore-scripts --prefix tools/people

2. Download the sources of the people to build. One body has 50 to 65 MB, and all 32 people need about 1.6 GB:

       python3 -I tools/people/download.py <work folder> w1 m1

3. Build. Six people take about 40 s:

       tools/people/build.sh <work folder> w1 m1

   The results are in `<work folder>/final`. The log of each Blender step is in `<work folder>/work`. The motions are built only once. Delete `work/hold-*.json` to build them again.
4. Compare with the published files, in numbers and in a picture. The number is the level of detail, 0 to 2. The picture needs Chrome and the packages of the main folder:

       node tools/people/compare.mjs <work folder> w1 m1
       node tools/people/pictures.mjs <work folder> <out.png> 0 w1 m1

5. Publish: copy `<id>.glb.gz` of the changed people, `clothes.webp`, `clothes-normals.webp` and `manifest.json` from `final` to `public/people/`. Update `public/people/CREDITS.md`. Run `npm test`.

Two builds of one person are not always equal. Blender removes triangles of some coats in a different order from run to run. A new build of w1, m1, c1 or c4 differs from the last one in the coat, and in some levels by a few triangles.

`sheet.mjs` copies the pictures of people who were not built from the published sheet. Each publication saves these pictures with loss once more. Build all people when the loss becomes visible.

## People in rooms

A coat has several layers of cloth. When the page made it thinner to serve as a shirt, the layers came through each other. For this reason a person in a room has a second file, `<id>-in.glb.gz`. It has the body of the avatar in its own clothes and with its own hair, and no coat, hat or scarf.

`indoors` in `people.json` asks for such a file. With the value `"apron"` it also has an apron, which the page shows only on the staff. `build.sh` makes these files too. This makes them alone, in about 5 s for each person. It needs only the bodies:

    tools/people/indoors.sh <work folder> w10 m11

Copy the files to `public/people/`. After a change of `indoors`, run `python3 -I tools/people/manifest.py <work folder>` and copy the manifest too. The sheet of clothes does not change. `reference/work/people-indoors` in the main copy of the repository has the bodies of 22 adults.

## Files

| File | Work |
|---|---|
| `people.json` | The list of people: body, coat, colours, corrections |
| `coats.json` | Source, author and licence of each coat |
| `download.py` | Gets the sources |
| `hat.py` | Takes the knitted hat from the avatar `Delivery_Male_01` |
| `motions.py`, `packMotions.mjs` | Cut the recordings to loops, and make the skating motion |
| `hold.py` | Finds the place of the cup in the hand, in the drinking pose |
| `person.py`, with `avatar.py` and `accessories.py` | Fits the coat to the body, and adds hat, scarf, bags and cup |
| `hairline.py` | Separates the painted hair of a head from the skin, so that the page can give it another colour. Its test is `test/people/test_hairline.py` |
| `indoors.py`, `indoors.sh` | Make the people without a coat and a hat |
| `pack.mjs`, with `cells.mjs` | Joins the parts to one mesh, makes three levels of detail and compresses |
| `sheet.mjs`, `manifest.py` | Write the sheet of clothes and the list for the page |

The Blender scripts are dense because they are the originals, restored from the records of the sessions that wrote them. They make the same bytes as the published files.

## Add a person

First check if a person of the list with other colours is enough. A member of a scene has `id`, `look`, `height` and `width`, see `src/scenes/groups/`. This costs no download.

1. Add an entry at the end of `people.json`. The order gives each person and each coat a cell in the sheet. A new entry in the middle, or a coat that another person used first, moves the cells of others, and then you must build all people.
2. Build, look at the picture from all sides, and correct the entry.

The sheet is full with 32 people. For more people, make it higher:
1. Add 256 to the second number of `SHEET` in `cells.mjs`. This gives 8 cells. Raise the limit of 32 there too.
2. Change 3072 in `src/people/material.js` to the same number.
3. Build all people, because every place in the sheet changes.

Fields of `people.json`:

- `avatar`, `garment`: the names in Rocketbox and in `coats.json`. `group` is `women`, `men`, `girls` or `boys`, and gives the motions.
- `hem`: the lower edge of the coat. 0 is the hip and 1 is the knee.
- `hat`: `beanie` or `slouch`, with `+pom` for a pompom. `scarfstyle`: `loop`, `snood`, `tails` or `none`.
- `coat`, `hatcolour`, `scarf`, `trousers`, `boots`, `gloves`: colours. The cloth is grey in the files, and the page gives other colours to most people.
- `fit`: corrections of the coat. `sleeve` is the length of the sleeve, `shx` the place of the shoulder, `wide` the width, `collar` the height of the collar.
- `bootz`: the height of the boots in metres. `legkeep`: how much of the leg stays under the coat. More hides gaps, and less hides trousers that come through the cloth.
- `wedge`: a sole as wide as the shoe takes the place of a high heel, because nobody wears those in the snow. `skirt`: the height of the lower edge of a skirt under the coat, in metres. The skirt then moves like the coat.
- `nohair`, `haircut`: hair to leave out, and hair to move. `hairs` gives the natural colours, see `manifest.py`.
- `fringe`, `hairlow`, `hairends`, `balding`, `blond`: help for `hairline.py` where the colours alone do not tell hair from skin. The first three are heights in the picture of the head, from 0 below to 1 above. Hair on the forehead reaches down to `fringe`, hair beside the face to `hairlow`, and all below the ears down to `hairends` is hair. `blond` compares the hue, because fair hair is as light as skin.
- `girth`, `size`, `headshape`: a wider body, a smaller person, another form of the head.

## Add a coat

1. Find a model with CC0 or CC BY in the Objaverse dataset, and add it to `coats.json`. The key is the first 8 characters of its number. The arms of the model must be stretched out or hang at an angle, and it must have no body inside.
2. Use the key as `garment` of a person. The sheet has cells for 13 coats, and 11 are used.
3. Build. The log prints a line `FIT` with the measured shoulder and scale. Correct with `fit`.
4. Add the credit to `public/people/CREDITS.md`.

## Special clothes

`src/scenes/wear/` makes clothes for people in scenes from cloth that follows the bones: `santa.js`, `wedding.js`, `skirt.js`, `coat.js`, `headwear.js`. `src/scenes/groups/` lists who wears what. A repair of the beard or of the clothes of the couple is a change there, without Blender.

## Put an object in a hand

1. Choose a pose that holds something. `src/people/holds.js` changes the arms of a walking person, and `src/people/gestures.js` gives places for the hands of a standing person. `closed` lists the hands that close.
2. Make the object in a file of `src/scenes/wear/`, like `held.js`: take a bone with `outfit.bone()`, add shapes with `outfit.shape()`, and set the matrix of the bone in `outfit.each()`. `wearer.grip('R')` is the place in the right hand.
3. Add the function to `dress` of the member in `src/scenes/groups/`.

For many people at once, use `Gear` in `src/people/gear/`. It draws all copies in one draw call.

Only the paper cup is a part of the person files, because any person can drink. `accessories.py` makes it.

## Add a motion

Add a Rocketbox recording to `CLIPS` in `motions.py`, with its length and how far the arms move away from the body, and add its name to `MOTIONS` in `download.py`. The part of the clip name before `_` is its act, see `ACTS` in `src/people/characters.js`. All clips of one skeleton are rows of one texture, and a texture has at most 8,192 rows on some phones. The men have about 5,900. Then build and publish the four files `animations-*.glb.gz` and the manifest. `reference/work/people-motions` in the main copy of the repository has the recordings of all clips.

A higher `tolerance` in `packMotions.mjs` makes smaller files, but it removes the slow movements of people who stand. A pose that changes only arms or legs does not need a recording. Make it in `src/people/moves/` or `src/people/gestures.js`.
