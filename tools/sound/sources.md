# Recordings for build.py

Put the files into one folder and pass it to `build.py`. WAV copies are made with `afconvert -f WAVE -d LEF32`.

| Path in the folder | Source | Licence |
| --- | --- | --- |
| `fleurs/` | FLEURS, Estonian, `data/et_ee`: dev.tsv, train.tsv, the clips of audio/dev.tar.gz in `dev/` and the first 230 MB of audio/train.tar.gz in `train/`. https://huggingface.co/datasets/google/fleurs | CC BY 4.0 |
| `snow/` | Walking in Snow by Corsica_S, https://opengameart.org/content/42-snow-and-gravel-footsteps | CC0 |
| `1318.wav`, `1845.wav`, `1145.wav`, `1444.wav`, `3446.wav` | Steps on concrete, steps on a pontoon, truck engine, water at a pontoon, one strike of a church bell. Joseph Sardin, https://bigsoundbank.com | CC0 |

Mozilla Common Voice needs an account, so it is not used.
The kannel, the noise and the doors are made in build.py.
