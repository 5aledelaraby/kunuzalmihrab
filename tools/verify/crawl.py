"""
Opens every page in the live sitemaps, then every script, style, font, image and icon those pages
use, and reports anything that does not answer 200.

Right after a deploy some edge locations still serve the previous page for a moment, and that page
points at the previous build's hashed files, which the new deployment no longer has. A file that
answers 404 is therefore not counted as broken straight away: the page that referenced it is
fetched again, and only a file the fresh page still references — and that still answers 404 — is
reported. A page that itself does not answer 200 is always reported.

Usage: python3 tools/verify/crawl.py https://kunuzalmihrab.com [workers]
Exit code 1 when a page or a file is broken.
"""
import concurrent.futures as cf
import os
import re
import sys
import urllib.error
import urllib.request

SITE = (sys.argv[1] if len(sys.argv) > 1 else "https://kunuzalmihrab.com").rstrip("/")
WORKERS = int(sys.argv[2] if len(sys.argv) > 2 else os.environ.get("CRAWL_WORKERS", "24"))
ASSET = re.compile(r"\.(css|js|woff2?|png|svg|ico|webp|jpg|jpeg|webmanifest)$")
REF = re.compile(r'(?:src|href)="(/[^"/][^"]*)"')


def get(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "kunuz-site-crawl"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read()
    except urllib.error.HTTPError as e:
        return e.code, "", b""
    except Exception as e:  # noqa: BLE001 - any failure is a broken address
        return 0, str(e)[:60], b""


def locs(xml):
    return re.findall(r"<loc>([^<]+)</loc>", xml)


def asset_paths(html):
    """The script/style/font/image addresses a page uses, as site paths."""
    out = set()
    for ref in REF.findall(html):
        path = ref.split("#")[0].split("?")[0]
        if ASSET.search(path):
            out.add(path)
    return out


def asset_ok(path):
    status, ctype, body = get(SITE + path)
    return status == 200 and bool(body) and "text/html" not in ctype


_, _, index = get(SITE + "/sitemap-index.xml")
pages = []
for sitemap in locs(index.decode()):
    _, _, body = get(sitemap)
    pages += locs(body.decode())
pages = sorted(set(pages))
print(f"sitemaps read: {len(pages)} pages", flush=True)

assets = {}  # path -> one page that referenced it
bad_pages = []
with cf.ThreadPoolExecutor(WORKERS) as ex:
    for i, (url, (status, _, body)) in enumerate(zip(pages, ex.map(get, pages)), 1):
        if status != 200:
            bad_pages.append((status, url))
            continue
        for path in asset_paths(body.decode("utf-8", "ignore")):
            assets.setdefault(path, url)
        if i % 2000 == 0:
            print(f"  opened {i}/{len(pages)} pages", flush=True)

print(f"pages {len(pages)}, broken {len(bad_pages)}; files {len(assets)}", flush=True)

paths = sorted(assets)
broken = []
with cf.ThreadPoolExecutor(WORKERS) as ex:
    for path, ok in zip(paths, ex.map(asset_ok, paths)):
        if not ok:
            broken.append(path)


def still_referenced(path):
    """Fetch the page that used the file again: is the same address still on it?"""
    page = assets[path]
    status, _, body = get(page)
    if status != 200:
        return True  # the page itself is unwell; keep the file reported rather than hide it
    return path in asset_paths(body.decode("utf-8", "ignore"))


bad_assets = []
for path in broken:
    # A file the fresh page no longer mentions belongs to the previous build: not a break.
    if still_referenced(path):
        status, _, _ = get(SITE + path)
        if status != 200:
            bad_assets.append((status, path))

print(f"files checked {len(paths)}, broken {len(bad_assets)} (after re-reading the pages)", flush=True)
for item in (bad_pages + bad_assets)[:30]:
    print(" ", item)
if not pages or bad_pages or bad_assets:
    sys.exit(1)
