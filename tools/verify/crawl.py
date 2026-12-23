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
import collections
import concurrent.futures as cf
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request

SITE = (sys.argv[1] if len(sys.argv) > 1 else "https://kunuzalmihrab.com").rstrip("/")
# 24 workers against one Cloudflare edge opened more sockets than one address is allowed, and the
# run sat on a socket until the job was cancelled (2026-12-23, twice). 10 is enough for 12k pages.
WORKERS = int(sys.argv[2] if len(sys.argv) > 2 else os.environ.get("CRAWL_WORKERS", "10"))
# A request gets 10s and one retry, and the whole crawl gets a wall-clock budget: a run that cannot
# finish must fail loudly inside the job's own timeout instead of hanging until someone cancels it.
TIMEOUT = float(os.environ.get("CRAWL_TIMEOUT", "10"))
ATTEMPTS = 2
BUDGET = float(os.environ.get("CRAWL_BUDGET", "300"))
DEADLINE = time.monotonic() + BUDGET
ERRORS = collections.Counter()
ERRORS_LOCK = threading.Lock()
ASSET = re.compile(r"\.(css|js|woff2?|png|svg|ico|webp|jpg|jpeg|webmanifest)$")
REF = re.compile(r'(?:src|href)="(/[^"/][^"]*)"')


def note(error):
    """Every failure is counted and printed at the end; none is swallowed in silence."""
    with ERRORS_LOCK:
        ERRORS[error] += 1


def get(url):
    if time.monotonic() > DEADLINE:
        note("crawl budget exhausted")
        return 0, "crawl budget exhausted", b""
    last = "no attempt made"
    for attempt in range(ATTEMPTS):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "kunuz-site-crawl"})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.status, r.headers.get("Content-Type", ""), r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return e.code, "", b""
            last = f"HTTP {e.code}"
        except Exception as e:  # noqa: BLE001 - any failure is a broken address
            last = f"{type(e).__name__}: {str(e)[:60]}"
        if attempt + 1 < ATTEMPTS:
            time.sleep(0.5)
    note(last)
    return 0, last, b""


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
opened = 0
with cf.ThreadPoolExecutor(WORKERS) as ex:
    for i, (url, (status, _, body)) in enumerate(zip(pages, ex.map(get, pages)), 1):
        if status != 200:
            bad_pages.append((status, url))
            continue
        opened += 1
        for path in asset_paths(body.decode("utf-8", "ignore")):
            assets.setdefault(path, url)
        if i % 2000 == 0:
            print(f"  opened {i}/{len(pages)} pages", flush=True)

print(f"pages {len(pages)}, opened {opened}, broken {len(bad_pages)}; files {len(assets)}", flush=True)
# An unfinished check must never look like a pass: a crawl that ran out of time checked less than it
# claims to, so it fails with its own message rather than reporting the untouched pages as broken.
INCOMPLETE = opened < len(pages)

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
if ERRORS:
    print(f"failures seen: {sum(ERRORS.values())}", flush=True)
    for message, n in ERRORS.most_common(5):
        print(f"  {n} × {message}", flush=True)
print(f"crawl took {time.monotonic() - (DEADLINE - BUDGET):.0f}s of a {BUDGET:.0f}s budget", flush=True)
for item in (bad_pages + bad_assets)[:30]:
    print(" ", item)
if INCOMPLETE:
    print(
        f"crawl incomplete: {opened} of {len(pages)} pages in {time.monotonic() - (DEADLINE - BUDGET):.0f}s"
        f" of a {BUDGET:.0f}s budget - raise CRAWL_BUDGET or lower CRAWL_WORKERS, then run it again",
        flush=True,
    )
if not pages or bad_pages or bad_assets or INCOMPLETE:
    sys.exit(1)
