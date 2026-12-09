# Information architecture

## URL scheme

All content URLs are language-prefixed; Arabic is the default and `x-default`.

| Path                                        | Page                                                   | Status                                                 |
| ------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| `/`                                         | Redirect to `/ar`                                      | ✅                                                     |
| `/{ar,en}`                                  | Home: search, continue reading, quick links, sections  | ✅                                                     |
| `/{lang}/quran`                             | Surah index with filter                                | ✅                                                     |
| `/{lang}/quran/{1-114}`                     | Surah reader (anchors `#v{s}-{a}`)                     | ✅                                                     |
| `/{lang}/quran/juz` · `/juz/{1-30}`         | Juz/hizb/quarter index · juz reader                    | ✅                                                     |
| `/{lang}/quran/page/{1-604}`                | Mushaf page reader                                     | ✅                                                     |
| `/{lang}/reciters` · `/reciters/{id}`       | Reciter directory · profile                            | ✅                                                     |
| `/{lang}/search?q=`                         | Quran search                                           | ✅                                                     |
| `/{lang}/library`                           | Bookmarks, history, favourites, recently played        | ✅                                                     |
| `/{lang}/encyclopedia`                      | Section map with status                                | ✅                                                     |
| `/{lang}/sources`                           | Provenance, licence status, cross-checks, review items | ✅                                                     |
| `/{lang}/quran/{s}/{a}`                     | Verse page (tafsir, related hadith, vocabulary)        | ⏳ with tafsir — not before it has substantial content |
| `/{lang}/radio` · `/radio/{id}`             | Radio                                                  | ⏳                                                     |
| `/{lang}/tafsir/{work}/{s}`                 | Tafsir reader                                          | ⏳                                                     |
| `/{lang}/hadith/{collection}/{book}/{n}`    | Hadith                                                 | ⏳                                                     |
| `/{lang}/topics/{path}`                     | Encyclopedia topic                                     | ⏳                                                     |
| `/{lang}/scholars/{slug}` · `/books/{slug}` | People and books                                       | ⏳                                                     |
| `/{lang}/adhkar/{category}`                 | Supplications                                          | ⏳                                                     |
| `/{lang}/learn/...`                         | Learning paths and courses                             | ⏳                                                     |

Slugs are language-specific when a page has a title in that language (planned for topics).

## Navigation

Header: brand, language switch, theme · primary nav: Quran, Reciters, Search, Library, Encyclopedia. Footer: dedication, Sources, Encyclopedia, data attribution. Breadcrumbs on every inner page (with JSON-LD). Persistent player at the bottom.

## Cross-linking (knowledge graph)

Planned link types, each backed by a cited `entity_relationships` row: verse → tafsir entries; verse ↔ hadith (cited in sharh or collections); verse → vocabulary/root; hadith → narrator, grading, sharh, fiqh issue; fiqh issue → positions per school → sources; person → events, places, works.
