"""Cuts the Arabic interface font to the letters the site writes with (Arabic, Persian and Urdu).

    pip install fonttools brotli
    python tools/fonts/cut-arabic.py

Reads the two weights of IBM Plex Sans Arabic from the @fontsource package (SIL Open Font License 1.1) and
writes them to apps/website/src/assets/fonts. Joining, ligatures and the places of the marks are kept
(every layout feature). What is left out (Arabic letters of other languages and the ready-joined forms)
still comes from the package's own file: see apps/website/src/styles/fonts.css.
Run it again after a new version of the package.
"""

from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / "apps/website/node_modules/@fontsource/ibm-plex-sans-arabic/files"
OUT = ROOT / "apps/website/src/assets/fonts"

# The whole Arabic block, so that no word is drawn from two files; the space; the joiners and hyphens; ﴿ ﴾ and ﷺ.
LETTERS = [0x20, *range(0x600, 0x700), 0x200C, 0x200D, 0x200E, 0x2010, 0x2011, 0xFD3E, 0xFD3F, 0xFDFA]


def cut(source: Path, target: Path) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    font = subset.load_font(str(source), options)
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=LETTERS)
    cutter.subset(font)
    subset.save_font(font, str(target), options)
    print(f"{target.name}: {source.stat().st_size} to {target.stat().st_size} bytes")


if __name__ == "__main__":
    import sys

    package = Path(sys.argv[1]) if len(sys.argv) > 1 else PACKAGE
    for weight in (400, 600):
        cut(
            package / f"ibm-plex-sans-arabic-arabic-{weight}-normal.woff2",
            OUT / f"plex-arabic-{weight}.woff2",
        )
