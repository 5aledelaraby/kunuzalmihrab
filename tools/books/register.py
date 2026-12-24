"""Writes the entries of data/books in data/licence-register.json (run after import_books.py)."""

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REG = ROOT / "data/licence-register.json"
WHAT = {
    "text": "the books' text, in reading pages, compressed",
    "contents": "the books' contents lists (chapter names and their places), compressed",
    "books": "one line per book: its slug, chapters, printed pages and opening",
    "words": "the index of the words in the texts, for search",
    "manifest": "which books are in which files",
    "topics": "for each topic of the encyclopedia, the chapters on it in the books and the opening words of one",
}
LICENCE = "https://creativecommons.org/licenses/by-nc-sa/4.0/"

manifest = json.loads((ROOT / "data/books/manifest.json").read_text("utf-8"))
reg = json.loads(REG.read_text("utf-8"))
reg["files"] = [f for f in reg["files"] if not f["path"].startswith("data/books/")]
for p in sorted((ROOT / "data/books").rglob("*")):
    if not p.is_file():
        continue
    kind = p.name.split(".")[0].split("-")[0]
    seg = next((s for s in manifest["segments"] if f"seg-{s['id']}" == p.parent.name), None)
    own = kind == "manifest"
    reg["files"].append(
        {
            "path": str(p.relative_to(ROOT)),
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
            "hashed": True,
            "records": sum(1 for b in manifest["books"].values() if not seg or b["segment"] == seg["id"]),
            "contains": [WHAT[kind]],
            "sourceIds": ["mihrab" if own else "openiti-2025.1.9"],
            "provider": "Made by tools/books/import_books.py"
            if own
            else "OpenITI corpus (Open Islamicate Texts Initiative), release 2025.1.9, https://doi.org/10.5281/zenodo.17767721",
            "providerVersion": "2025.1.9",
            "retrievedAt": "2026-12-24T21:00:00Z",
            "licence": {
                "document": "MIHRAB's own data" if own else LICENCE,
                "documentDate": "2013-11-25",
                "readOn": "2026-12-24",
            },
            "rights": {
                "display": {"value": "allowed", "note": "With credit, for non-commercial use (CC BY-NC-SA 4.0)."},
                "store": {"value": "allowed", "note": "CC BY-NC-SA 4.0."},
                "redistribute": {"value": "allowed", "note": "Under the same licence, with credit, not for sale."},
                "modify": {
                    "value": "allowed",
                    "note": "Under the same licence. Here only the layout changed (pages, headings); the words are as in the source.",
                },
                "aiUse": {"value": "unknown", "note": "The licence says nothing about it; none planned."},
            },
            "status": "own_work" if own else "compliant",
            "action": "Each book's page names the corpus, its licence and the file it came from. The licence is non-commercial: before the site shows ads or sells anything, take these books out or get permission.",
        }
    )
REG.write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n", "utf-8")
print(sum(f["path"].startswith("data/books/") for f in reg["files"]), "files of data/books in the register")
