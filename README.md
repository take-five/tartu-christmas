# Tartu at Christmas

A walk through Tartu, Estonia, on a winter evening before Christmas. The page shows the whole city in 3D, with people, traffic and buses on their real lines.
It is plain JavaScript with [three.js](https://threejs.org) and runs in a browser with WebGL 2.

This is a private hobby project. It is not connected with the places, companies and institutions that it shows.

Page: https://take-five.github.io/tartu-christmas/

The page first asks which world to open, and loads only that one. `?city` or `?globe` at the end of the address opens one directly, and a link in the menu changes to the other.

The snow globe has only the centre of Tartu, with Raekoja plats, the frozen river and Toome hill. Its code is in `src/globe/`. The town is frozen at first. The player wakes it at nine places along one way, in any order, with one press of E at each: a lantern at Kaarsild, the Leaning House, the bell of the town hall, Rüütli street, the university, the foot of Toome hill, Angel's Bridge, Devil's Bridge and the great bell in the cathedral ruins.

- `src/globe/wake/stages.js` has the list of places with their texts, and `districts.js` the part of the town that wakes at each.
- `src/globe/path/way.js` has the streets between them, and `src/globe/places/` what the player presses.
- `src/globe/path/scenes/` has the small scenes along the way. To add one, write a plan with a place, the figures and what they do, as in `students.js`, and add its name to `PLANS` in `index.js`. The figures stand frozen until the district of that place wakes.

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
