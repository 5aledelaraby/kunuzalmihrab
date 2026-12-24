"""How a word is looked up. apps/website/src/lib/books/words.ts does exactly the same in the
browser; scripts/test/books.test.ts holds the two together with tools/books/words.fixture.json.

Letters are compared without vowel marks, with one form of alef, yaa, taa marbuta and hamza
carriers, and without a joined «and», «so» and the article. This is for finding only: the text
that is shown is never changed.
"""

from __future__ import annotations

import functools
import re

SHARDS = 512
MARKS = {c: None for c in [*range(0x0610, 0x061B), 0x0640, *range(0x064B, 0x0660), 0x0670, *range(0x06D6, 0x06EE)]}
FORMS = {ord(k): v for k, v in {"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"}.items()}
TABLE = {**MARKS, **FORMS}
WORD = re.compile("[\u0621-\u064a]{2,}")


@functools.lru_cache(maxsize=2_000_000)
def stem(w: str) -> str:
    n = len(w)
    if n >= 6 and w[1:3] == "ال" and w[0] in "وفبك":
        return w[3:]
    if n >= 6 and w[1:3] == "لل" and w[0] in "وف":
        return w[3:]
    if n >= 5 and w[:2] in ("ال", "لل"):
        return w[2:]
    if n >= 5 and w[0] in "وف":
        return w[1:]
    return w


def tokens(text: str) -> list[str]:
    return [stem(w) for w in WORD.findall(text.translate(TABLE))]


def shard_of(term: str) -> int:
    h = 0x811C9DC5
    for c in term:
        h = (h ^ ord(c)) * 0x01000193 & 0xFFFFFFFF
    return h % SHARDS
