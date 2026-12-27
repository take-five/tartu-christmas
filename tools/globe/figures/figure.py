# Usage: Blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> <id> look <picture.png> [view ...]
#        Blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> <id> build <folder>
# The first one draws the fine model. The second one bakes it and writes <id>.bin, <id>.png and <id>-n.png for build.sh.
import importlib
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from kit import Figure  # noqa: E402

MAKERS = {'m6': 'baker', 'w7': 'townswoman', 'm8': 'otter', 'c8': 'helper'}
# The turn of the camera, its height above the place it looks at, its distance, that place, the lens and the size of the picture.
FRAMES = {'m6': (0.85, 1.14), 'w7': (0.8, 1.21), 'm8': (0.78, 1.22), 'c8': (0.68, 0.82)}


def views(name, wanted):
    middle, head = FRAMES[name]
    tall = middle * 2.05
    away = tall * 2.05
    sides = {'front': 0.0, 'quarter': 0.62, 'side': 1.57, 'back': 3.5, 'other': -0.7}
    out = {k: (turn, 0.25, away, middle, 46) for k, turn in sides.items()}
    out['face'] = (0.12, 0.06, 1.35, head, 46)
    out['cheek'] = (0.75, 0.1, 1.35, head, 46)
    out['near'] = (0.3, 0.0, 0.8, head, 46)
    return [out[k] for k in wanted]


joints, name, mode, target, *rest = sys.argv[sys.argv.index('--') + 1:]
start = time.time()
fig = Figure(name, json.loads(Path(joints).read_text())[name])
importlib.import_module(MAKERS[name]).make(fig)
fig.build_fine()
print(f'modelled in {time.time() - start:.0f} s')
if mode == 'look':
    wanted = rest or ['front', 'quarter', 'side', 'back']
    fig.pictures(target, views(name, wanted), size=(760, 760) if set(wanted) & {'face', 'cheek', 'near'} else (520, 760))
else:
    from export import write
    fig.bake()
    write(fig, Path(target))
print(f'done in {time.time() - start:.0f} s')
