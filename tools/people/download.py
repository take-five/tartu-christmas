"""Downloads the bodies, motions and coats that the given people need. Usage: python3 -I download.py <work folder> <id> ...
Bodies and motions: Microsoft Rocketbox, MIT. Coats: copies of Sketchfab models in the Objaverse dataset, CC BY 4.0, see coats.json."""
import hashlib, json, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
COMMIT = '0943055db6ec570bcef9f2c8b41c9e5467c808f9'
ROCKETBOX = f'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/{COMMIT}/'
TREE = f'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/{COMMIT}?recursive=1'
OBJAVERSE = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
# The first four bodies carry the motions of women, men, girls and boys. The hat comes from the last one.
ALWAYS = {'Female_Adult_14', 'Male_Adult_12', 'Female_Child_01', 'Male_Child_01', 'Delivery_Male_01'}
MOTIONS = {f'{sex}_{name}.max.fbx' for sex in 'fm' for name in (
    'walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_stroll_01', 'walk_fast_01', 'walk_slow_01', 'walk_slow_02',
    'idle_neutral_01', 'idle_waiting_01', 'idle_neutral_05', 'idle_neutral_04', 'idle_touch_face_01', 'idle_look_around_03',
    'gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_neutral_03', 'gestic_listen_neutral_01', 'gestic_listen_relaxed_01',
    'drink_idle', 'drink_drinking', 'sit_chair_idle_neutral_01', 'sit_chair_idle_neutral_02', 'sit_chair_idle_relaxed_01',
    'sit_table_idle_neutral_01', 'sit_table_idle_look_around', 'sit_table_gestic_thoughtful', 'work_table')}
UNUSED = ('_facial', 'wrinkle', 'specular')

def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'generic-client'}), timeout=180).read()

def rocketbox(work, avatars):
    listing = work / 'rb-meta' / 'tree.json'
    if not listing.exists():
        listing.parent.mkdir(parents=True, exist_ok=True)
        listing.write_bytes(fetch(TREE))
    for blob in json.loads(listing.read_text())['tree']:
        parts = blob['path'].split('/')
        name = parts[-1]
        if blob['path'].startswith('Assets/Avatars/') and len(parts) > 4 and parts[3] in avatars and name.endswith(('.fbx', '.tga')) and not any(word in name for word in UNUSED):
            yield ROCKETBOX + urllib.parse.quote(blob['path']), work / f'rb-{parts[3]}' / name, blob['sha']
        elif blob['path'].startswith('Assets/Animations/all_animations_max_motextr_') and name in MOTIONS:
            yield ROCKETBOX + urllib.parse.quote(blob['path']), work / 'rb-anims' / name, blob['sha']

def save(job):
    url, target, sha = job
    if target.exists(): return 0
    data = fetch(url)
    if sha and hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest() != sha: raise ValueError(f'{url} is not the expected file')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return len(data)

if __name__ == '__main__':
    work, ids = Path(sys.argv[1]), sys.argv[2:]
    people, coats = [json.loads((HERE / name).read_text()) for name in ('people.json', 'coats.json')]
    jobs = list(rocketbox(work, ALWAYS | {people[i]['avatar'] for i in ids}))
    jobs += [(OBJAVERSE + coats[c]['file'], work / f'coat-{c}' / f'{c}.glb', None) for c in sorted({people[i]['garment'] for i in ids})]
    with ThreadPoolExecutor(8) as pool: size = sum(pool.map(save, jobs))
    print(len(jobs), 'files,', round(size / 1e6), 'MB downloaded')
