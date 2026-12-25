# Pictures behind shop windows

A shop window shows flat pictures at several depths. `src/city/facade/shopView.js` draws them, and `src/city/facade/shopKinds.js` says which pictures each kind of shop has.

Blender 5.2 renders the pictures. The people come from the work folder of `tools/people`.

    python3 -I tools/shopWindows/download.py <work folder>/ph
    blender -b --factory-startup -P tools/shopWindows/render.py -- <work folder>/ph <people folder> <folder for the pictures> [group-name ...]
    python3 tools/shopWindows/pack.py <folder with pictures> [folder ...]
    node tools/shopWindows/shops.mjs <town.json of tools/town>

- `scenes.py` says what stands in each picture, and `streetFood.py` does so for the kebab and wok places. `things.py` has the goods that we draw ourselves, and `studio.py` the models, the light and the camera.
- Things must not touch the left and right edge of a display, because the picture repeats there. The pictures of clothes and seats have three places each, and the page picks every place alone. Nothing may reach into the next place.
- The guests who sit behind a table have a picture of their own, `seats-*-behind`, because the page shows them 0.45 m farther away than the table.
- `pack.py` writes the two files in `public/tex` in the order of `src/city/facade/shopCells.json`.
- `hours.mjs` prints the opening hours of a shop for a door in `data/fronts`.
- `shops.mjs` writes `src/data/shops.json` from OpenStreetMap. `kindOf.mjs` finds the kind of a shop from its tags and its name.
