# Third-party material

The MIT licence covers only our own code. See `LICENSE`. All material below keeps its own licence, and so does everything that we derived from it.
The MIT licence also does not cover our models of artworks, and the names, signs and logos of the places shown. The rights to them belong to their owners.

This is a private hobby project. It is not connected with the places, companies and institutions that it shows.

## Data

| What | Where in the project | Source and licence |
| --- | --- | --- |
| Streets, paths, water, uses of buildings | `public/city.json`, `public/town/`, `src/data/plats.json`, `src/data/shops.json`, `test/fixtures/`, `test/support/riverSites.json` | © OpenStreetMap contributors, extract of December 2026, https://www.openstreetmap.org/copyright. Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/ |
| Buildings, trees, ground heights | the same files and `public/heights.bin` | Building 3D model data (LOD2) 14.11.2026, trees 27.08.2025, elevation data (DTM and DSM, 1 m) downloaded 22.12.2026: Republic of Estonia Land and Spatial Development Board (Maa- ja Ruumiamet). Open data licence, https://geoportaal.maaruum.ee/opendata-licence. Changed |
| Looks of houses and streets | `data/`, `public/fronts.json`, `public/streets.json`, some modules in `src/` | Our own measurements. Orthophotos and aerial photos of 2022 to 2024: Republic of Estonia Land and Spatial Development Board, same licence. Street photos: the files in `data/` name each photo with its author and licence. The project contains no photo |
| Wall and roof materials, years, and the heights of new houses | `src/data/registry.js`, `tools/town/registry.json` | Estonian Building Registry, Maa- ja Ruumiamet, December 2026. We found no licence for it, and we will remove it on request: https://github.com/take-five/tartu-christmas/issues. Changed: we kept three values for each house and grouped them |
| Bus lines, stops and times | `public/town/buses.json`, `public/town/rides.json` | Open data of the Estonian public transport register, Ministry of Regional Affairs and Agriculture, Tartu city feed (GTFS) of 07.12.2026, timetable of 23.12.2026. The ministry states that the data is freely available to everyone, and names no licence: https://www.agri.ee/regionaalareng-uhistransport/uhistransport-ja-reisimine/uhistranspordiregistri-avaandmed. Changed |

The derived map data is available under the ODbL 1.0. The files are in this repository, and `tools/` has the programs that make them.

## Pictures, people and sounds

| What | Where in the project | Source and licence |
| --- | --- | --- |
| Surfaces | `public/tex/` | Poly Haven, CC0, https://polyhaven.com/license |
| Pictures behind shop windows | `public/tex/shop_fronts.avif`, `public/tex/shop_rooms.avif` | Rendered by `tools/shopWindows` from our own forms, models of Poly Haven (CC0, https://polyhaven.com/license, listed in `tools/shopWindows/models.txt`), and the people and coats of the next two rows. Changed |
| Bodies, faces, hats and motion of people | `public/people/` | Microsoft Rocketbox, MIT, https://github.com/microsoft/Microsoft-Rocketbox. Changed. `public/people/CREDITS.md` lists the avatars |
| Coats and jackets | `public/people/` | Eleven models from Sketchfab, CC BY 4.0, listed below. Changed |
| Horse | `public/horse.bin.gz`, `public/tex/horse.webp` | "HORSE [DRAFT HORSE]" by BlueMesh, https://sketchfab.com/3d-models/horse-draft-horse-725065392aad4b04b7a172f8cd965497, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed: simplified, with a new coat, mane, harness and motion |
| Dog | `public/dog.bin.gz`, `public/tex/dog.webp` | "Rora - Dobermann" by Tessa Cowan 3D, https://sketchfab.com/3d-models/rora-dobermann-9c066ff5286e4daea0d40e5a3f1141ec, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed: the form of an Estonian Hound, simplified, with a new coat, collar, skeleton and motion |
| Voices | `public/sound.bin` | FLEURS, Google, https://huggingface.co/datasets/google/fleurs, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed: cut and mixed |
| Steps on concrete and wood, engine, water, bell | `public/sound.bin` | Joseph Sardin, BigSoundBank, https://bigsoundbank.com/licenses.html, CC0 |
| Steps on snow | `public/sound.bin` | Corsica_S, https://opengameart.org/content/42-snow-and-gravel-footsteps, CC0 |
| Steps of the horse on stone | `public/hooves.bin` | "Horse Clip Clopping Downhill (stereo)" by swiftoid, https://freesound.org/s/182504/, CC0 |
| Steps of the horse in snow | `public/hooves.bin` | "Horse Walking on a Path" by Joseph Sardin, BigSoundBank, https://bigsoundbank.com/horse-walking-on-a-path-s1854.html, CC0 |
| Piece of the brass quartet | `public/music/roseBrass.mp4` | "Es ist ein Ros entsprungen" (Üks roosike on tõusnud) by Michael Praetorius (1609), arranged by Michel Rondeau, played by Michel Rondeau and Marthe Jobidon (trumpets), Eric Vaillancourt and Steve Guerin (trombones), from Musopen, https://commons.wikimedia.org/wiki/File:Es_ist_ein_Ros_entsprungen_brass_ensemble.ogg, CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/. Changed: one channel, silence at the ends removed, new loudness, compressed. The changed recording has the same licence, CC BY-SA 3.0 |
| Songs at the market | `public/music/silentNightViolin.mp4` | "Cicha noc" (Silent Night) by Franz Xaver Gruber (1818), arranged by Marcin Kuczewski, played by Magdalena Laskowska (violin) and Alicja Mazurek (percussion), recorded by Bartłomiej Kozielski, Studio Accantus, © Stowarzyszenie Wikimedia Polska, https://commons.wikimedia.org/wiki/File:Cicha_noc_-_instrumental.wav, CC BY 3.0, https://creativecommons.org/licenses/by/3.0/. Changed: the first two verses with a fade at the end, one channel, the tones of a small speaker, even loudness, compressed |
| Songs at the market | `public/music/silentNightGuitars.mp4` | "Silent Night" by Franz Xaver Gruber (1818), played on guitars and arranged by wsams, from "Christmas 2010", https://archive.org/details/Christmas2010_264, CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/. Changed: the first two verses with a fade at the end, one channel, the tones of a small speaker, even loudness, compressed. The changed recording has the same licence, CC BY-SA 3.0 |
| Piece of the street musician | `public/music/bourree.mp4` | J. S. Bach, Partita No. 1 in B minor, BWV 1002, "Tempo di Borea", played by John Garner, https://musopen.org/music/13574-violin-partita-no-1-bwv-1002/, CC BY 3.0, https://creativecommons.org/licenses/by/3.0/. Changed: one channel, silence at the ends removed, new loudness, compressed |

Coats and jackets, all CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). We changed all of them: fitted, simplified, recoloured and merged.

- "Female Overcoat" by 3DGunsmith, https://sketchfab.com/3d-models/4bc89e3be7fb4c11b3b1153e9ea384dd
- "Tan Woman's Coat" by nicoletabb, https://sketchfab.com/3d-models/e31287fefdfb444aaae36ce68fa5ce16
- "Jacket" by nancythompson, https://sketchfab.com/3d-models/2c940d298d7e417fabbb0bea3324f7b7
- "Turtle Neck and PeaCoat" by Shaquille Horton-Mcglaston, https://sketchfab.com/3d-models/83d077705836402eb86e713d3396f9be
- "Men's Jacket" by FrazierChristopher, https://sketchfab.com/3d-models/a7665e0f9f9c4b1fb3cccb14a5bbbba0
- "Heavy Worn Jacket" by ALCArt, https://sketchfab.com/3d-models/7abd885594bc4b18ad1ea5828c7a45ee
- "Wool Jacket" by DerekHill1, https://sketchfab.com/3d-models/09bdd9d188e9405b88bbafdbbffbd93d
- "Hooded Jacket" by ArtDevice, https://sketchfab.com/3d-models/562280813fa74612a89369d4b791e011
- "Corduroy Jacket" by oaperez1996, https://sketchfab.com/3d-models/9aed1de5f9434435a461c597360d9a91
- "Grey Suede Jacket" by IsraelK, https://sketchfab.com/3d-models/a01d9f81e26749aabd7bdca3726236f5
- "Fleece Jacket" by Jonathan Millhauser, https://sketchfab.com/3d-models/26e7c5710ca5471d9f5f977dd1499ea0

## Code and fonts

| What | Where in the project | Source and licence |
| --- | --- | --- |
| three.js 0.188.0 | in the built page | three.js authors, https://threejs.org, MIT |
| meshoptimizer decoder | in the built page, as a part of three.js | Arseny Kapoulkine, https://github.com/zeux/meshoptimizer, MIT |
| Alegreya and Alegreya Sans | `public/fonts/` | Huerta Tipográfica, https://github.com/huertatipografica, SIL Open Font License 1.1 |

Vite and playwright-core are used only to build and to measure. They are not a part of the page.

## MIT License: three.js, meshoptimizer, Microsoft Rocketbox

Copyright © 2010-2026 three.js authors

Copyright (C) 2016-2026, by Arseny Kapoulkine

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## SIL Open Font License: Alegreya, Alegreya Sans

Copyright 2011 The Alegreya Project Authors (https://github.com/huertatipografica/Alegreya)

Copyright 2013 The Alegreya Sans Project Authors (https://github.com/huertatipografica/Alegreya-Sans)

-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
