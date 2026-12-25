"""python3 -I download.py <work folder>. Gets the models of models.txt from Poly Haven (CC0), with textures of 1k."""
import json
import pathlib
import sys
import urllib.request

HERE = pathlib.Path(__file__).parent
target = pathlib.Path(sys.argv[1])


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "model-download/1.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


for name in (HERE / "models.txt").read_text().split():
    folder = target / name
    if (folder / "done").exists():
        continue
    formats = json.loads(get(f"https://api.polyhaven.com/files/{name}")).get("gltf")
    if not formats:
        print(name, "has no glTF file")
        continue
    main = formats["1k"]["gltf"]
    for path, url in [(f"{name}.gltf", main["url"]), *((p, f["url"]) for p, f in main["include"].items())]:
        file = (folder / path).resolve()
        if not file.is_relative_to(folder.resolve()):
            raise ValueError(f"{path} is outside of its folder")
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(get(url))
    (folder / "done").touch()
    print(name, flush=True)
