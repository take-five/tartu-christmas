# Recordings for build.py

Put the files into one folder and pass it to `build.py`. WAV copies are made with `afconvert -f WAVE -d LEF32`.

| Path in the folder | Source | Licence |
| --- | --- | --- |
| `fleurs/` | FLEURS, Estonian, `data/et_ee`: dev.tsv, train.tsv, the clips of audio/dev.tar.gz in `dev/` and the first 230 MB of audio/train.tar.gz in `train/`. https://huggingface.co/datasets/google/fleurs | CC BY 4.0 |
| `snow/` | Walking in Snow by Corsica_S, https://opengameart.org/content/42-snow-and-gravel-footsteps | CC0 |
| `1318.wav`, `1845.wav`, `1145.wav`, `1444.wav`, `3446.wav` | Steps on concrete, steps on a pontoon, truck engine, water at a pontoon, one strike of a church bell. Joseph Sardin, https://bigsoundbank.com | CC0 |

Mozilla Common Voice needs an account, so it is not used.
The noise and the doors are made in build.py.

# Recordings for hooves.py

| File in the folder | Source | Licence |
| --- | --- | --- |
| `fs182504.mp3` | Horse Clip Clopping Downhill (stereo) by swiftoid, https://freesound.org/s/182504/. This is the preview in high quality, because the original needs an account | CC0 |
| `1854.flac` | Horse Walking on a Path by Joseph Sardin, https://bigsoundbank.com/horse-walking-on-a-path-s1854.html | CC0 |

No free recording of a single horse in snow was found. The page plays the low thud from the path together with the steps of a person in snow.

# Recordings for pieces.py

`node tools/sound/decode.mjs <recording> <folder>/<name>.s16` decodes a recording, and `pieces.py <folder> <repository>` makes the files of the page.

| File in the folder | Source | Licence |
| --- | --- | --- |
| `rose.s16` | "Lo, How a Rose E'er Blooming", Michael Praetorius 1609, English words by Theodore Baker 1894. The U.S. Army Chorus, album "Christmas with the Chorus". https://commons.wikimedia.org/wiki/File:U.S._Army_Band_-_Lo_How_a_Rose.ogg | Public domain, work of the US federal government |
| `garner7.s16` | J. S. Bach, Partita No. 1, BWV 1002, "Tempo di Borea", played by John Garner. `bach-violin/audio/john-garner/` in https://github.com/salu133445/bach-violin-dataset, which has it from https://musopen.org/music/13574-violin-partita-no-1-bwv-1002/ | CC BY 3.0 |

# Recordings for carols.py

| File in the folder | Source | Licence |
| --- | --- | --- |
| `Silent_Night_(choral).ogg` | "Silent Night", Franz Xaver Gruber and Joseph Mohr, arranged by Col. Samuel R. Loboda and Maj. Dwayne S. Milburn of the U.S. Army. The U.S. Army Chorus, album "Christmas with the Chorus". https://commons.wikimedia.org/wiki/File:Silent_Night_(choral).ogg | Public domain, work of the US federal government |
| `U.S._Army_Band_-_Hark!_The_Herald_Angels_Sing.ogg` | "Hark! The Herald Angels Sing", Felix Mendelssohn 1840, arranged by William H. Cummings 1855. The same choir and album. https://commons.wikimedia.org/wiki/File:U.S._Army_Band_-_Hark!_The_Herald_Angels_Sing.ogg | Public domain, work of the US federal government |

Other carols of the album are not used, because their pages do not name the person who made the arrangement.
