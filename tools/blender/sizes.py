"""Writes made/README.md: every finished picture, its size in pixels and in KB, and its limit."""
from pathlib import Path

from PIL import Image

MADE = Path(__file__).resolve().parent / "made"
rows = ["# Finished pictures", "", "| Picture | Pixels | KB | Limit in KB |", "| --- | --- | --- | --- |"]
for p in sorted([*MADE.glob("*.webp"), *MADE.glob("*.jpg")]):
    limit = 120 if p.stem.startswith("hero-") else 150 if p.suffix == ".jpg" else 40
    size = p.stat().st_size / 1000
    assert size < limit, f"{p.name} is over its limit"
    rows.append(f"| `{p.name}` | {'x'.join(map(str, Image.open(p).size))} | {size:.1f} | {limit} |")
(MADE / "README.md").write_text("\n".join(rows) + "\n")
print("\n".join(rows))
