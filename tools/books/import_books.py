#!/usr/bin/env python3
"""Imports books from a checkout of the OpenITI release into data/books (see README.md here).

    python3 tools/books/import_books.py <openiti checkout> --segment 01 --books slug,slug,…
    python3 tools/books/import_books.py <openiti checkout> --segment 02 --all-new

Books, authors and subjects are listed in books.tsv, authors.tsv and subjects.tsv beside this file:
adding a book is a line there and one run, no code. Each run writes one segment, which is never
rewritten afterwards, so a later batch does not touch the files of an earlier one.
"""

from __future__ import annotations

import argparse
import collections
import csv
import hashlib
import json
import os
import re
import sys
from multiprocessing import Pool
from pathlib import Path

import brotli
import zopfli.gzip

sys.path.insert(0, str(Path(__file__).resolve().parent))
from openiti import MARK, parse  # noqa: E402
from words import SHARDS, shard_of, tokens  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "data" / "books"

PART = 7000  # letters in one reading page (about five printed pages)
PACK = int(os.environ.get("PACK", 480_000))  # bytes of one file a phone downloads (about 105 KB on the wire)
SHELF = 150_000  # bytes of one file of contents: small books share one
BUNDLE = 24_000_000  # bytes of one file in the repository, which holds many packs end to end

SURA = re.compile(r"^(\S.{0,20}?)\s?:\s?\(\s?\d+\s?\)")
BARE = re.compile(r"^\W*(?:\d+\W*)?(?:فصل|باب|مسألة|فرع|فائدة|تنبيه|قاعدة|ذكر|بحث|لطيفة|مطلب|وصل|تتمة|المسألة|الفصل|الباب|حكاية)\W*$")


def rows(name: str) -> list[dict[str, str]]:
    with open(HERE / name, encoding="utf8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE, restval=""))


def split_long(block: str) -> list[str]:
    """A paragraph that runs over many printed pages is shown page by page."""
    if len(block) < 3200 or block[0] != "p":
        return [block]
    out, cur = [], "p"
    for piece in re.split(r"(?=⟦\d+:\d+⟧)", block[1:]):
        if len(cur) + len(piece) > 2600 and len(cur) > 900:
            out.append(cur.rstrip())
            cur = "p"
        cur += piece
    out.append(cur.rstrip())
    return [b for b in out if len(b) > 1]


def split_parts(blocks: list[str]) -> list[list[str]]:
    parts: list[list[str]] = []
    cur: list[str] = []
    size = 0
    for b in blocks:
        lv = int(b[0]) if b[0].isdigit() else 0
        only_heads = all(x[0].isdigit() for x in cur)
        cut = (
            (lv == 1 and size > 900)
            or (lv == 2 and size > PART * 0.35)
            or (lv and size > PART * 0.7)
            or size > PART * 1.25
            or (size > 1500 and size + len(b) > PART * 1.8)
        )
        if cur and cut and not only_heads:
            parts.append(cur)
            cur, size = [], 0
        cur.append(b)
        size += len(b)
    if cur:
        if parts and size < 500 and not any(x[0].isdigit() for x in cur):
            parts[-1].extend(cur)
        else:
            parts.append(cur)
    return parts


def contents(toc: list[list], parts: list[list[str]]) -> list[list]:
    """The list of headings a reader picks from. Only the list is touched, never the text:
    a heading that is just "a section" shows the words that follow it, and a commentary whose
    headings are ayahs gets the name of the surah above them."""
    suras = sum(1 for t in toc if SURA.match(t[1]))
    out, sura = [], ""
    for level, title, i, k in toc:
        if BARE.match(title):
            rest = [b for b in parts[i][k + 1 : k + 3] if not b[0].isdigit()] or [
                b for b in (parts[i + 1][:1] if i + 1 < len(parts) and k + 1 == len(parts[i]) else [])
            ]
            words = MARK.sub("", rest[0][1:]).split() if rest else []
            if words:
                title = f"{title.strip(' :')}: {' '.join(words[:9])}{' …' if len(words) > 9 else ''}"
        if suras > 40:
            m = SURA.match(title)
            if m and m.group(1) != sura:
                sura = m.group(1)
                out.append([1, f"سورة {sura}", i, k])
            if m:
                level, title = 2, re.sub(r"(?:\s\.)+\s*$", " …", title)
        out.append([level, title, i, k])
    return out


def build(job: tuple[dict[str, str], str]) -> dict:
    book, root = job
    path = Path(root) / "data" / book["version"].split(".")[0] / ".".join(book["version"].split(".")[:2]) / book["version"]
    raw = path.read_text(encoding="utf8")
    meta = dict(re.findall(r"^#META# \d+\.(\w+)\s*:: (.*)$", raw[: raw.find("#META#Header#End#")], re.M))
    volumes = {int(v) for v in book["volumes"].split(",")} if book.get("volumes") else None
    blocks, report = parse(raw, volumes, book["start"], book["end"], book["cut"], book["label"], book["heads"])
    # The title page repeated as the first line says nothing the page does not already say.
    parts = split_parts([x for b in blocks for x in split_long(b)])
    toc, pages, page, vols = [], [], None, set()
    for i, part in enumerate(parts):
        first = None
        for k, b in enumerate(part):
            for v, p in MARK.findall(b):
                page = (int(v), int(p))
                vols.add(page[0])
                first = first or page
            if b[0].isdigit():
                toc.append([int(b[0]), re.sub(r"\s+", " ", MARK.sub("", b[1:])).strip(), i, k])
        pages.append(list(first or page or (0, 0)))
    toc = contents(toc, parts)
    index = []
    for part in parts:
        count: collections.Counter[str] = collections.Counter()
        for b in part:
            count.update(tokens(MARK.sub(" ", b[1:])))
        index.append(count)
    ed = [meta.get(k, "") for k in ("EdEDITOR", "EdPUBLISHER", "EdPLACE", "EdNUMBER", "EdYEAR")]
    if ed[3] in ("NODATA", ""):
        ed[3] = meta.get("EdNumber", "")
    clean = lambda s: "" if s in ("NODATA", "NOTGIVEN", "NOCODE") else re.sub(r"[¶\s]+", " ", s.replace("&quot;", '"')).strip(" .")
    return {
        "slug": book["slug"],
        "parts": parts,
        "toc": toc,
        "pages": pages,
        "vols": len(vols) or 1,
        "letters": sum(len(b) for p in parts for b in p),
        "edition": [clean(x) for x in ed],
        "sha256": hashlib.sha256(raw.encode()).hexdigest(),
        "report": report,
        "index": index,
    }


def varint(n: int) -> bytes:
    out = bytearray()
    while n > 127:
        out.append(n & 127 | 128)
        n >>= 7
    out.append(n)
    return bytes(out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--segment", required=True)
    ap.add_argument("--books", default="")
    ap.add_argument("--all-new", action="store_true")
    ap.add_argument("--quality", type=int, default=11)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_file = OUT / "manifest.json"
    manifest = json.loads(manifest_file.read_text("utf8")) if manifest_file.exists() else {"segments": [], "books": {}}
    if any(s["id"] == a.segment for s in manifest["segments"]):
        last = manifest["segments"][-1]
        if last["id"] != a.segment:
            sys.exit(f"segment {a.segment} exists and is not the last one")
        manifest["segments"].pop()
        manifest["books"] = {k: v for k, v in manifest["books"].items() if v["segment"] != a.segment}
    wanted = {s for s in a.books.split(",") if s}
    todo = [b for b in rows("books.tsv") if b["slug"] in wanted or (a.all_new and b["slug"] not in manifest["books"])]
    missing = wanted - {b["slug"] for b in todo}
    if missing or not todo:
        sys.exit(f"nothing to import, or not in books.tsv: {sorted(missing)}")

    base = sum(s["parts"] for s in manifest["segments"])
    first_pack = sum(len(s["packs"]) for s in manifest["segments"])
    first_shelf = sum(len(s["shelves"]) for s in manifest["segments"])
    out = OUT / f"seg-{a.segment}"
    out.mkdir(exist_ok=True)
    for old in out.iterdir():
        old.unlink()

    gid, start, packs, pack_starts = base, base, [], []
    cur: list[list[str]] = []
    size = 0
    heads: list[str] = []
    shelves: list[str] = [""]
    postings: dict[str, bytearray] = {}
    freq: collections.Counter[str] = collections.Counter()
    last: dict[str, int] = {}
    total = 0

    def flush() -> None:
        nonlocal cur, size, start
        if cur:
            pack_starts.append(start)
            packs.append(json.dumps(cur, ensure_ascii=False, separators=(",", ":")))
            start, cur, size = gid, [], 0

    with Pool() as pool:
        for r in pool.imap(build, [(b, a.source) for b in todo], chunksize=1):
            weight = sum(len(b.encode()) for p in r["parts"] for b in p)
            if size and size + weight > PACK and weight > PACK * 0.4:
                flush()
            manifest["books"][r["slug"]] = {
                "segment": a.segment,
                "base": gid,
                "parts": len(r["parts"]),
                "vols": r["vols"],
                "letters": r["letters"],
                "edition": r["edition"],
                "sha256": r["sha256"],
            }
            row = json.dumps({r["slug"]: {"toc": r["toc"], "pages": r["pages"]}}, ensure_ascii=False, separators=(",", ":"))
            if shelves[-1] and len(shelves[-1].encode()) + len(row.encode()) > SHELF:
                shelves.append("")
            shelves[-1] = row if not shelves[-1] else f"{shelves[-1][:-1]},{row[1:]}"
            manifest["books"][r["slug"]]["shelf"] = first_shelf + len(shelves) - 1
            heads.append(json.dumps({"slug": r["slug"], "toc": [t for t in r["toc"] if t[0] <= 2][:400], "headings": len(r["toc"]), "pages": r["pages"][0], "first": r["parts"][0]}, ensure_ascii=False, separators=(",", ":")))
            for part, count in zip(r["parts"], r["index"]):
                w = sum(len(b.encode()) + 3 for b in part)
                if size and size + w > PACK:
                    flush()
                cur.append(part)
                size += w
                for term, n in count.items():
                    tf = 0 if n == 1 else 1 if n == 2 else 2 if n < 6 else 3
                    postings.setdefault(term, bytearray()).extend(varint((gid - last.get(term, 0)) << 2 | tf))
                    last[term] = gid
                    freq[term] += 1
                gid += 1
            total += r["letters"]
            rep = r["report"]
            print(f"{r['slug']}: {len(r['parts'])} pages, {len(r['toc'])} headings, {r['letters']:,} letters"
                  + (f", left out: {rep['dropped']}" if rep["dropped"] else ""), flush=True)
        flush()

    with Pool() as pool:
        squeezed = pool.map(gzip, packs, chunksize=2)
        shelved = pool.map(gzip, shelves, chunksize=2)
    bundles = [bytearray()]
    for z in squeezed:
        if bundles[-1] and len(bundles[-1]) + len(z) > BUNDLE:
            bundles.append(bytearray())
        bundles[-1] += z
    # A word on almost every page finds nothing: it is left out of the index.
    parts_here = gid - base
    stop = {t for t, c in freq.items() if c > parts_here * 0.5 and parts_here > 400}
    shards: list[list[str]] = [[] for _ in range(SHARDS)]
    for t in postings:
        if t not in stop:
            shards[shard_of(t)].append(t)
    blob = bytearray()
    for terms in shards:
        body = bytearray()
        for t in sorted(terms):
            name = t.encode()
            body += bytes([len(name)]) + name + varint(freq[t]) + varint(last[t]) + varint(len(postings[t])) + postings[t]
        blob += len(body).to_bytes(4, "little") + body
    for k, data in enumerate(bundles):
        (out / f"text-{k}.bin").write_bytes(data)
    (out / "contents.bin").write_bytes(b"".join(shelved))
    (out / "books.br").write_bytes(squeeze("\n".join(heads).encode()))
    (out / "words.br").write_bytes(squeeze(bytes(blob), a.quality))
    manifest["segments"].append(
        {
            "id": a.segment,
            "base": base,
            "parts": parts_here,
            "packs": [len(z) for z in squeezed],
            "packStarts": pack_starts,
            "shelves": [len(z) for z in shelved],
            "stop": sorted(stop),
        }
    )
    manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).replace("},", "},\n") + "\n", "utf8")
    sizes = {f.name: f.stat().st_size for f in sorted(out.iterdir())}
    print(f"segment {a.segment}: {len(todo)} books, {parts_here} pages, {len(packs)} packs, {len(shelves)} shelves, {len(postings):,} words, {total:,} letters")
    print(sizes, sum(sizes.values()))


def gzip(text: str) -> bytes:
    return zopfli.gzip.compress(text.encode(), numiterations=5)


def squeeze(raw: bytes, quality: int = 11) -> bytes:
    return brotli.compress(raw, quality=quality, lgwin=24)


if __name__ == "__main__":
    main()
