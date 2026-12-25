"""Makes the home page's picture in its three sizes, and the Blender file it comes from.
With Blender itself:  blender -b --python-exit-code 1 -P tools/blender/make_hero.py -- OUT_FOLDER [--middle] [--draft | --no-render]
With the bpy module:  python tools/blender/make_hero.py OUT_FOLDER [--middle] [--draft | --no-render]
Writes hero-mihrab.blend and hero-mihrab-render.png, then hero-mihrab-1600.webp, -800 and -400. Blender's
own Python has no Pillow: there it stops after the render and prints the command that makes the WebP files."""
import argparse
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("out", type=Path)
args.add_argument("--middle", action="store_true", help="the mihrab in the middle, saved as hero-mihrab-middle")
args.add_argument("--no-render", action="store_true", help="only save the .blend file")
args.add_argument("--draft", action="store_true", help="smaller and quicker")
a = args.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else None)

import icon_kit  # noqa: E402
from scenes import hero_mihrab  # noqa: E402

a.out.mkdir(parents=True, exist_ok=True)
start = time.time()
hero_mihrab.build(*((800, 450, 32) if a.draft else (1600, 900, 112)), middle=a.middle)
name = "hero-mihrab-middle" if a.middle else "hero-mihrab"
raw = (a.out / f"{name}-render.png").resolve()
icon_kit.bpy.ops.wm.save_as_mainfile(filepath=str(raw.with_name(f"{name}.blend")), compress=True)
if a.no_render:
    sys.exit()
icon_kit.render(raw)
print(f"hero: rendered in {time.time() - start:.0f} s with Blender {icon_kit.bpy.app.version_string}")
try:
    import PIL  # noqa: F401
except ImportError:
    print(f"To finish it: python3 {HERE / 'finish.py'} hero {raw} {a.out / name}")
else:
    from finish import hero

    hero(raw, a.out / name)
