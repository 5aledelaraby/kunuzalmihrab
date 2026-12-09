"""
Opens every page in the live sitemaps, then every script, style, font, image and icon those pages
use, and reports anything that does not answer 200 (adapted from vicuna-eg.com).

Usage: python3 tools/verify/crawl.py https://kunuzalmihrab.com
Exit code 1 when a page or a file is broken.
"""
import concurrent.futures as cf
import re
import sys
import urllib.error
import urllib.request

SITE = (sys.argv[1] if len(sys.argv) > 1 else "https://kunuzalmihrab.com").rstrip("/")
ASSET = re.compile(r"\.(css|js|woff2?|png|svg|ico|webp|jpg|jpeg|webmanifest)$")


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


_, _, index = get(SITE + "/sitemap-index.xml")
pages = []
for sitemap in locs(index.decode()):
    _, _, body = get(sitemap)
    pages += locs(body.decode())
pages = sorted(set(pages))

assets, bad_pages = set(), []
with cf.ThreadPoolExecutor(16) as ex:
    for url, (status, _, body) in zip(pages, ex.map(get, pages)):
        if status != 200:
            bad_pages.append((status, url))
            continue
        for ref in re.findall(r'(?:src|href)="(/[^"/][^"]*)"', body.decode("utf-8", "ignore")):
            path = ref.split("#")[0].split("?")[0]
            if ASSET.search(path):
                assets.add(path)

bad_assets = []
with cf.ThreadPoolExecutor(16) as ex:
    for path, (status, ctype, body) in zip(sorted(assets), ex.map(lambda a: get(SITE + a), sorted(assets))):
        if status != 200 or not body or "text/html" in ctype:
            bad_assets.append((status, path))

print(f"pages {len(pages)}, broken {len(bad_pages)}; files {len(assets)}, broken {len(bad_assets)}")
for item in (bad_pages + bad_assets)[:30]:
    print(" ", item)
if not pages or bad_pages or bad_assets:
    sys.exit(1)
