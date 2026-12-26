"""Makes one icon from its script in icons/.
With Blender itself:  blender -b --python-exit-code 1 -P tools/blender/make_icon.py -- NAME OUT_FOLDER [--draft | --no-render]
With the bpy module:  python tools/blender/make_icon.py NAME OUT_FOLDER [--draft | --no-render]
Writes NAME.blend and NAME-render.png, then NAME.png (1024 px, transparent), NAME-512.webp and NAME-256.webp
(each under 40 KB) and NAME-preview.png. Blender's own Python has no Pillow: there it stops after the render and prints the
command that finishes it."""
import argparse
import importlib
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
NAMES = sorted(p.stem for p in (HERE / "icons").glob("*.py"))

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("name", choices=NAMES)
args.add_argument("out", type=Path)
args.add_argument("--no-render", action="store_true", help="only save the .blend file")
args.add_argument("--draft", action="store_true", help="smaller and quicker, to look at a shape")
a = args.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else None)

import icon_kit  # noqa: E402  (after the arguments, because Blender takes a moment to load)
import real_kit  # noqa: E402

icon = importlib.import_module(f"icons.{a.name}")
a.out.mkdir(parents=True, exist_ok=True)
start = time.time()
size, samples = (512, 32) if a.draft else (768, 64)
icon_kit.studio(size=size, samples=samples)
stones = real_kit.set_materials()
icon_kit.relief(icon.build(stones), stones["ground"])
name = a.name.replace("_", "-")  # the files carry the names the site uses
raw = a.out / f"{name}-render.png"
icon_kit.bpy.ops.wm.save_as_mainfile(filepath=str((a.out / f"{name}.blend").resolve()), compress=True)
if a.no_render:
    sys.exit()
icon_kit.render(raw.resolve())
print(f"{a.name}: rendered in {time.time() - start:.0f} s with Blender {icon_kit.bpy.app.version_string}")
try:
    import PIL  # noqa: F401
except ImportError:
    print(f"To finish it: python3 {HERE / 'finish.py'} {raw} {a.out / name}")
else:
    from finish import finish

    finish(raw, a.out / name)
