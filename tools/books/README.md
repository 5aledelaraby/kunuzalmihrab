# The Islamic books

The library at `/books` reads classical books whose texts come from the
[OpenITI corpus](https://openiti.org) (release 2025.1.9, CC BY-NC-SA 4.0: credit, same licence,
non-commercial use only). The text is never written, corrected or summarized here.

| File              | What it holds                                                                         |
| ----------------- | ------------------------------------------------------------------------------------- |
| `books.tsv`       | one line per book: address, subject, author, titles, a short description, source      |
| `authors.tsv`     | one line per author, oldest first                                                     |
| `subjects.tsv`    | the subjects, in the order they are shown                                             |
| `openiti.py`      | reads an OpenITI file into headings, paragraphs, verses and printed page numbers      |
| `words.py`        | how words are looked up (the browser's copy is `apps/website/src/lib/books/words.ts`) |
| `import_books.py` | writes the texts of some books as a new batch in `data/books`                         |
| `register.py`     | writes the batch into `data/licence-register.json`                                    |

## Adding books

1. Get the corpus: `git clone --filter=blob:none --no-checkout https://github.com/OpenITI/RELEASE`, then
   check out the files you need.
2. Add a line to `books.tsv` (and to `authors.tsv` for a new author). `volumes`, `start`, `end` and `cut`
   are only for texts that need them: other volume counts, or an editor's introduction or index to leave
   out (the words the book itself begins and ends with).
3. `pip install brotli zopfli`, then
   `python3 tools/books/import_books.py <corpus> --segment 05 --books slug-one,slug-two`
   (`--all-new` takes every book that has no text yet). `PACK=800000` before it puts more pages in each
   file, which keeps the number of files down for books of many volumes.
4. `python3 tools/books/topics.py` finds the encyclopedia's topics in the new books too.
5. `python3 tools/books/register.py`, then `pnpm check`.

Nothing else is needed: the build makes a page for every imported book, and the lists, the sitemap and
the search include it. A batch is never rewritten once it is live, because readers' phones keep its
files; if a text has to change, import the books again and raise `TEXT_VERSION` in
`apps/website/src/lib/books/catalog.ts`.

## The encyclopedia's topics

`topics.tsv` has a line per topic: its section (`topic-sections.tsv`), address, names, what a chapter on
it is called (`names`: patterns on the heading without vowels and without «كتاب», «باب»), what only looks
like it (`not`), the site's own pages about it (`links`) and, where the usual choice does not suit, the books to quote from
(`quote`, or `-` for none). `topics.py` looks for these names in the
contents of every imported book and writes `data/books/topics.json`;
`python3 tools/books/topics.py --names zakah` shows which headings a topic finds.

Only books whose author died long enough ago for the work to be free are taken, and only texts that
OpenITI publishes under its licence.
