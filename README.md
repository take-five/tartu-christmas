# Tartu at Christmas

A walk through Tartu, Estonia, on a winter evening before Christmas. The page shows the whole city in 3D, with people, traffic and buses on their real lines.
It is plain JavaScript with [three.js](https://threejs.org) and runs in a browser with WebGL 2.

This is a private hobby project. It is not connected with the places, companies and institutions that it shows.

Page: https://take-five.github.io/tartu-christmas/

With `?globe` at the end of the address, the page opens the centre of Tartu inside a snow globe, with Raekoja plats, the frozen river and Toome hill. Its code is in `src/globe/`. The town is frozen at first. The player wakes it in three steps: the bell rope on the square, the lantern at Kaarsild and the great bell in the cathedral ruins. The list of steps is in `src/globe/wake/stages.js`, and what leads from one to the next is in `src/globe/path/`.

## Run

Node.js 24 or newer is needed.

    npm ci
    npm run dev

`npm run build` writes the page to `dist/`. It works from any folder of a web server.

## Test

    npm test

These commands need Google Chrome:

- `npm run check-build` opens the build in `dist/` as GitHub Pages serves it.
- `npm run measure` measures loading, frame times and memory. The limits are in `src/budget.js`.
- `npm run heat` measures the power of the GPU. It works only on a Mac.

## Folders

- `src/`: the page. The folders are named after the things in the city.
- `public/`: map data, people, surfaces, sounds and fonts.
- `data/`: descriptions of houses and streets that we measured in photos. Start with `tools/fronts/README.md` and `tools/streets/README.md`.
- `tools/`: programs that make the data and measure the page.

A push to `master` runs the tests, builds the page and deploys it to GitHub Pages. See `.github/workflows/pages.yml`.

## Data

- Streets and water: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0
- Buildings, trees and ground: Republic of Estonia Land and Spatial Development Board, [open data licence](https://geoportaal.maaruum.ee/opendata-licence)
- Materials of houses and heights of new houses: Estonian Building Registry. We found no licence for it, and we will remove it on request
- Buses: open data of the Estonian public transport register

## Licence

The MIT licence covers only our own code. See [LICENSE](LICENSE).

The map data and everything derived from it, the people, sounds, surfaces, fonts and other third-party material keep their own licences.
The derived map data is available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
[THIRD_PARTY.md](THIRD_PARTY.md) lists all sources and licences.
