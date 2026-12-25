"""Reads one OpenITI mARkdown text and turns it into the library's blocks.

The words of the book are kept exactly as the source has them. Only the source's own markup is
read or set aside: line wraps (~~), page markers (PageV01P012), milestones (ms012), tags such as
@QB@ … @QE@ around a quoted ayah, headings (### |), and what a modern editor added around the
author's text (the publisher's card, notes under the line, orphan note numbers, sections marked
|EDITOR|, the editor's introduction and the printed indexes). Nothing is corrected or completed.

A block is a string whose first character says what it is:
    1-5  a heading of that level      p  a paragraph      v  a line of verse
Page markers stay inside the text as ⟦volume:page⟧ at the place where that printed page begins.
"""

from __future__ import annotations

import html
import re

HEADER_END = "#META#Header#End#"
PAGE = re.compile(r"@?Page(?:End)?V(\d+)P(\d+)")
MARK = re.compile(r"⟦(\d+):(\d+)⟧")

# Sections a modern editor or publisher adds. A heading that matches is left out together with
# everything under it, up to the next heading of the same level or above.
EDITORIAL = re.compile(
    r"مقدم[ةه] (?:ال)?(?:محقق|تحقيق|ناشر|معلق|طبع[ةه]|مصحح)|مقدم[ةه] (?:الطبعة|التحقيق|الناشر)"
    r"|كلم[ةه] (?:ال)?(?:محقق|ناشر|مصحح|طبع)|تقديم (?:فضيلة|الشيخ|الأستاذ|الدكتور|بقلم)|بين يدي (?:الكتاب|التحقيق)"
    r"|ترجم[ةه] (?:ال)?(?:مؤلف|مصنف|الإمام المؤلف)|التعريف ب(?:المؤلف|الكتاب|المصنف)"
    r"|(?:ال)?عمل(?:ي|نا)? في (?:ال)?(?:تحقيق|كتاب)|منهج(?:ي|نا)? في (?:ال)?تحقيق|منهج التحقيق"
    r"|وصف (?:ال)?(?:مخطوط|نسخ|أصل)|نسب[ةه] الكتاب|صور (?:ال)?(?:مخطوط|نسخ)|نماذج من (?:ال)?(?:مخطوط|نسخ)"
    r"|النسخ (?:الخطية|المعتمدة)|رموز (?:التحقيق|النسخ)"
    r"|^\W*(?:ال)?فه(?:رس|ارس) (?:ال)?(?:محتويات|موضوعات|كتاب|أبواب|آيات|أحاديث|أعلام|مصادر|مراجع)|^\W*(?:ال)?(?:فهرس|فهارس)(?: (?:ال)?(?:عام|علمي|فني|تفصيلي)[ةه]?)?\W*$"
    r"|^\W*(?:ال)?مصادر و(?:ال)?مراجع|^\W*(?:ال)?مراجع\W*$|ثبت (?:ال)?(?:مصادر|مراجع)|قائمة (?:ال)?(?:مصادر|مراجع)"
    r"|حياة (?:ال)?مؤلف|^\W*(?:شكر وتقدير|إهداء)\W*$|خاتم[ةه] (?:ال)?(?:طبع|تحقيق|محقق)"
)
CARD = re.compile(r"^\W*(?:الكتاب|المؤلف|المحقق|الناشر|الطبعة|عدد (?:الأجزاء|الصفحات)|تحقيق|دراسة|تنبيه|أعده|مصدر الكتاب|عام النشر|المترجم|صفحة المؤلف)\s*:")
NUMBER_ONLY = re.compile(r"^[\W\d_]*\d[\W\d_]*$")
JK_LEVEL = re.compile(r"^\|*\s*(\d)\s*\(\s*(.+?)\s*(?:\)?|\)\s*\d)\s*$", re.S)
VERSE = re.compile(r"^(.{8,75}?)\s\.\.\.\s(.{8,75})$")


def _clean_inline(s: str, pipes: bool) -> str:
    s = re.sub(r"@QB@\s*", "﴿", s)
    s = re.sub(r"\s*@QE@?", "﴾", s)
    s = re.sub(r"\^\s*\(\s*", "﴿", s)
    s = re.sub(r"\s*\)\s*\^", "﴾", s)
    s = re.sub(r"@[A-Z]+\d*@?|@\d+@?|@_|\$RWY\$|\b(?:AUTO|CHECK|EMPTY PAGE|EMPTY)\b|#", " ", s)
    s = re.sub(r"\s?\(¬\d+\)", "", s)
    # Signs the source types for the printed one: [ $ ] and [ & ] are ﷺ, / < … > / are «…».
    s = re.sub(r"\[ [$&] \]", "ﷺ", s)
    s = re.sub(r"/\s*<\s*([^<>]+?)\s*>\s*/", r"«\1»", s)
    s = re.sub(r"/ /\s*%?\s*=?\s*\d*\s*/ /|~:section:|﴿<|>﴾|! ?\d+ ?<|> ?\d+ ?!|(?:^|(?<=\s))(?:[$@&=+<>•°_]|//+|/ /|\+\+|\$\$|_{4,}|S\d+)(?=\s|$)", " ", s)
    s = re.sub(r"(?<=\s)\* \d{1,2} \*(?=\s)", " ", s)
    s = re.sub(r"\{[ظأبو]?\s*/\s*\d+\s*[أب]?\}|\{[أظب] / \d+ ?[أب]?\}|\[[وقظ]\s?\d+\s?/?\s?[أبو]?\]", "", s)
    s = re.sub(r"\\\s*(\d+)\s*\\", r"(\1)", s)
    s = s.replace("\\", " ").replace("`", " ").replace("^", " ").replace("¬", "")
    if pipes:
        s = s.replace("|", " ")
    s = html.unescape(s.replace("&quot;", '"'))
    return re.sub(r"[ \t\r\n\u200f\u200e\u200d\x00-\x08\x0b-\x1f]+", " ", s).strip()


def _strip_note_numbers(body: str) -> tuple[str, int]:
    """Orphan note numbers: (1) (2) (3) starting again on every printed page, their notes gone."""
    pages = re.split(r"(PageV\d+P\d+)", body)
    num = re.compile(r"\s?\((\d{1,3})\)(?!\s*[(\[]?\s*سورة)")
    begins, seen = 0, 0
    for seg in pages[::2]:
        ns = [int(x) for x in num.findall(seg)]
        if ns:
            seen += 1
            begins += ns[0] == 1
    if seen < 12 or begins / seen < 0.72:
        return body, 0
    removed = 0
    for k in range(0, len(pages), 2):
        expect = 1

        def sub(m: re.Match[str]) -> str:
            nonlocal expect, removed
            if int(m.group(1)) == expect:
                expect += 1
                removed += 1
                return ""
            return m.group(0)

        pages[k] = num.sub(sub, pages[k])
    return "".join(pages), removed


def parse(
    raw: str,
    volumes: set[int] | None = None,
    start: str = "",
    end: str = "",
    cut: str = "",
    label: str = "",
    heads: str = "",
) -> tuple[list[str], dict]:
    """Blocks of one text, and what was set aside (for the import report).

    start, end: words of the source where the author's own text begins, and where something that is
    not the author's begins again (an editor's life of the author, a copyist's or printer's note).
    "@3" after them means their third occurrence. cut: a pattern of an editor's inline additions.
    label: a pattern of the lines a publisher prints before every piece of the commentary (the
    book's own name, thousands of times). They stay in the text, as lines and not as headings.
    heads: a pattern of lines that are headings in the book but were not marked in the source.
    """
    i = raw.find(HEADER_END)
    if i < 0:
        raise ValueError("not an OpenITI text")
    body = raw[i + len(HEADER_END) :]
    body = body.replace("PageEndV", "PageV").replace("\xa0", " ")
    # Two books on one page: under the rule stands the other one, up to the end of that page.
    body = re.sub(r'<span[^<>]{0,60}hr">[\s~]*</span>[\s~]*Q?(.*?)(?=PageV\d+P\d+)', r"\n# \1\n# ", body, flags=re.S)
    body = re.sub(r"</?[a-zA-Z][^<>\n]{0,80}>", " ", body)
    report: dict = {"dropped": [], "notes": 0}

    # The card of the printed edition at the head of Shamela texts, up to the end of page 0.
    m = re.search(r"PageV00P000(?!.*PageV00P000)", body[:6000], re.S)
    if m and CARD.search(re.sub(r"\n[#~]+ ?", " ", body[: m.end()][:400]).replace("PageV00P000", "").strip()):
        body = body[m.end() :]
    # Notes under the line: from the rule to the end of that printed page.
    body, n = re.subn(r"\n# ?_{5,}.*?(?=PageV\d+P\d+)", "\n", body, flags=re.S)
    report["notes"] = n
    body, report["numbers"] = _strip_note_numbers(body)

    # A marker closes its page; move the number to where the page begins.
    marks = [(m.start(), m.end(), int(m.group(1)), int(m.group(2))) for m in PAGE.finditer(body)]
    if marks:
        out, at = [], 0
        for k, (a, b, v, p) in enumerate(marks):
            if k == 0 and v and body[:a].strip("# \n~|"):
                out.append(f"\n⟦{v}:{p}⟧ ")
            out.append(body[at:a])
            nxt = marks[k + 1] if k + 1 < len(marks) else None
            if nxt and nxt[2:] != (v, p) and nxt[2]:
                out.append(f" ⟦{nxt[2]}:{nxt[3]}⟧ ")
            at = b
        out.append(body[at:])
        body = "".join(out)

    if cut:
        body = re.sub(cut, " ", body)
    if len(re.findall(r"(?:رسول الله|النبي) & (?!\s)", body)) > 100:
        body = re.sub(r"(?<=[\u0600-\u06ff]) & (?=[\u0600-\u06ff])", " ﷺ ", body)
    for sign in (r"\*", "b"):
        if len(re.findall(rf"(?:رسول الله|النبي) {sign} ", body)) > (100 if sign != "b" else 5):
            body = re.sub(rf"(رسول الله|النبي) {sign} ", r"\1 ﷺ ", body)
    pipes = body.count("|") - body.count("\n### |") > 60 and body.count(" | ") > 15
    # al-Jami' al-Kabir's texts use a lone star as a printer's sign, never between two half-lines.
    if ":: JK" in raw[:400]:
        body = re.sub(r"(?<=[\s(~])\*(?=[\s)])", " ", body)
    body = re.sub(r"\bms\d+\b|\bMilestone\d+\b", " ", body)
    body = re.sub(r"\n+[ \t]*~~ ?", " ", body)

    blocks: list[str] = []
    skip = 0  # level of the editorial section being left out (0 = none)
    prefix = ""  # a heading that is only a number belongs to the paragraph after it
    editor = False
    pending = ""  # page mark met inside something that was left out

    def add(kind: str, text: str) -> None:
        nonlocal prefix, pending
        text = _clean_inline(text, pipes)
        if pending:
            text = f"{pending} {text}"
            pending = ""
        bare = MARK.sub("", text).strip(" #*-–—|:.،")
        if not re.search(r"\w", bare) or re.fullmatch(r"\[?ص\s?: ?\d+\]?", bare):
            keep = MARK.findall(text)
            if keep:
                pending = f"⟦{keep[-1][0]}:{keep[-1][1]}⟧"
            return
        if kind == "p":
            if prefix:
                text, prefix = f"{prefix} {text}", ""
            if "%~%" in text:
                blocks.append("v" + re.sub(r"\s*%~%\s*", " ... ", text).replace("%", " ").strip())
                return
            if text.count("%") > 1:
                for k, piece in _poem(text):
                    blocks.append(k + piece)
                return
            text = text.replace("%", " ")
            v = VERSE.match(MARK.sub("", text).strip())
            if v and 0.55 < len(v.group(1)) / len(v.group(2)) < 1.8:
                kind = "v"
        else:
            text = text.strip(" *|")
            if text.startswith(":"):  # the source's bold type, not a title
                blocks.append("p" + text)
                return
            text = re.sub(r"^\]\s*:?\s*|^\[(?=[^\]]*$)|(?<=\S)\s*:\s*$", "", text).strip()
            if text.startswith("[") and text.endswith("]") and text.count("[") == 1:
                text = text[1:-1].strip()
        blocks.append(kind + text)

    for line in re.split(r"\n+", body):
        line = line.strip()
        if not line:
            continue
        level, text = 0, ""
        if line.startswith("### "):
            tag, _, text = line[4:].partition(" ")
            if tag.startswith("|") and "EDITOR" in tag:
                editor = True
                continue
            if tag.startswith("|") and "PARATEXT" in tag:
                editor = False
                continue
            editor = False
            bars = re.match(r"^\|+(?=$|AUTO$|[A-Z]*AUTO)", tag)
            if bars:
                level = min(len(bars.group(0)), 5)
            elif tag.startswith("$"):
                text = text.strip()
                if len(text) <= 70 and "DIC_BIB" not in tag:
                    level = 5
            else:
                text = line[4:]
        else:
            text = re.sub(r"^#+ ?", "", line)
            if re.match(r"^\|+ ", text) or re.match(r"^\|*\s*\d\s*\(\s*\S", text):
                m = JK_LEVEL.match(text)
                if m and len(m.group(2)) <= 220:
                    level, text = min(int(m.group(1)) + 0 or 1, 5), m.group(2)
                elif text.startswith("|"):
                    bars = len(text) - len(text.lstrip("|"))
                    t = text.lstrip("| ").strip()
                    head = re.match(r"^\W*\d*\W*(?:ال)?(?:باب|كتاب|فصل|ذكر|مسألة|فائدة|قاعدة|مقدمة|سورة|الجزء|القسم|المبحث|المطلب|فرع|تنبيه|خاتمة|النوع|المقصد|حرف|بيان)\b", MARK.sub("", t))
                    level = min(bars, 5) if len(t) <= (110 if head else 55) else 0
                    text = t
        if editor:
            got = MARK.findall(line)
            if got:
                pending = f"⟦{got[-1][0]}:{got[-1][1]}⟧"
            continue
        if level:
            title = _clean_inline(MARK.sub("", text), True)
            if skip and level > skip:
                continue
            skip = 0
            if EDITORIAL.search(title) and len(title) < 90:
                skip = level
                report["dropped"].append(title)
                continue
            if title and NUMBER_ONLY.match(title) and len(title) < 24:
                prefix = f"{prefix} {title}".strip()
                got = MARK.findall(text)
                if got:
                    pending = f"⟦{got[-1][0]}:{got[-1][1]}⟧"
                continue
            if len(title) > 260:
                level = 0
        if skip:
            got = MARK.findall(line)
            if got:
                pending = f"⟦{got[-1][0]}:{got[-1][1]}⟧"
            continue
        if not text.strip():
            continue
        if level:
            if prefix:
                blocks.append("p" + prefix)
                prefix = ""
            add(str(level), text)
        elif text.strip():
            add("p", text)

    if label or heads:
        bare = [MARK.sub("", b[1:]).strip(" []():") for b in blocks]
        for i, b in enumerate(blocks):
            if label and b[0].isdigit() and re.fullmatch(label, bare[i]):
                blocks[i] = "p" + b[1:]
            elif heads and b[0] == "p" and re.fullmatch(heads, bare[i]):
                blocks[i] = "1" + b[1:]
    blocks = _between(blocks, start, end)
    if volumes:
        keep, vol = [], None
        for b in blocks:
            got = MARK.findall(b)
            if got:
                vol = int(got[-1][0])
            if vol is None or vol in volumes:
                keep.append(b)
        blocks = keep
    return _levels(blocks), report


def _find(blocks: list[str], words: str) -> int:
    words, _, nth = words.partition("@")
    left = int(nth or 1)
    for i, b in enumerate(blocks):
        if words in MARK.sub("", b).replace("  ", " "):
            left -= 1
            if not left:
                return i
    raise ValueError(f"not in the text: {words}")


def _between(blocks: list[str], start: str, end: str) -> list[str]:
    if end:
        blocks = blocks[: _find(blocks, end)]
    if start:
        blocks = blocks[_find(blocks, start) :]
    return blocks


def _poem(text: str) -> list[tuple[str, str]]:
    """% first half % % second half % … as the source types verse, inside or outside prose."""
    before, *halves, after = text.split("%")
    halves = [h.strip() for h in halves if MARK.sub("", h).strip(" .$")]
    bare = [MARK.sub("", h).strip() for h in halves]
    if len(halves) % 2 or not halves or max(map(len, bare)) > 90 or min(map(len, bare)) < 6:
        return [("p", re.sub(r"\s+", " ", text.replace("%", " ")).strip())]
    out = [("p", before.strip())] if MARK.sub("", before).strip(" .") else []
    if not out and before.strip():
        halves[0] = f"{before.strip()} {halves[0]}"
    out += [("v", f"{a} ... {b}") for a, b in zip(halves[::2], halves[1::2])]
    if MARK.sub("", after).strip(" .$"):
        out.append(("p", after.strip()))
    elif MARK.search(after):
        out[-1] = (out[-1][0], f"{out[-1][1]} {after.strip(' .$')}")
    return out


def _levels(blocks: list[str]) -> list[str]:
    """Heading levels without gaps, so the first level in use becomes 1."""
    used = sorted({int(b[0]) for b in blocks if b[0].isdigit()})
    to = {lv: min(k + 1, 5) for k, lv in enumerate(used)}
    return [str(to[int(b[0])]) + b[1:] if b[0].isdigit() else b for b in blocks]
