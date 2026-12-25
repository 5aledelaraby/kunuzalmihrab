"""Makes one icon from its script in icons/.
Usage: python tools/blender/make_icon.py NAME OUT_FOLDER [--draft]
Writes NAME.png (1024 px, transparent), NAME.webp (160 px, the site's size) and NAME-preview.png."""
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
args.add_argument("--draft", action="store_true", help="smaller and quicker, to look at a shape")
a = args.parse_args()

import finish  # noqa: E402  (after the arguments, because Blender takes a moment to load)
import icon_kit  # noqa: E402

icon = importlib.import_module(f"icons.{a.name}")
a.out.mkdir(parents=True, exist_ok=True)
start = time.time()
size, samples = (512, 32) if a.draft else (1024, 128)
icon.build(icon_kit.studio(size=size, samples=samples, view=icon.VIEW, center=icon.CENTER))
raw = a.out / f"{a.name}-render.png"
icon_kit.render(raw)
finish.finish(raw, a.out / a.name)
raw.unlink()
print(f"{a.name}: made in {time.time() - start:.0f} s -> {a.out}")
