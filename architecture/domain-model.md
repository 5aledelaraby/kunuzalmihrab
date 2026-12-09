# Domain model

MIHRAB is organised in bounded contexts. Each context owns its data and rules and exposes them through a package. Contexts marked _planned_ have their model defined here and in [database-design.md](database-design.md) but no tables yet: tables arrive with the phase that uses them, so nothing exists without code and tests behind it.

| Context                 | Package                   | Status                       | Core entities                                                                                    |
| ----------------------- | ------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Quran                   | `@mihrab/quran`           | implemented                  | QuranEdition, Surah, Ayah, AyahText, divisions (Juz, Hizb, Rub, Page), Translation               |
| Audio                   | `@mihrab/audio`           | implemented                  | Reciter, Recitation (moshaf), Riwayah, MoshafType, RecitationSurah, Track, Queue                 |
| Search                  | `@mihrab/search`          | implemented (Quran scope)    | SearchQuery, SearchHit, SearchProvider                                                           |
| Provenance & editorial  | `@mihrab/content`         | implemented (rules + schema) | Source, SourceReference, LicenseStatus, ContentItem, ContentVersion, EditorialReview, AuditEvent |
| Knowledge graph         | `@mihrab/content` + DB    | schema only                  | Topic, EntityRelationship                                                                        |
| Identity & access       | DB                        | schema only                  | User, Role, Permission                                                                           |
| Radio                   | `@mihrab/sources` adapter | planned (Phase 3)            | RadioStation, StreamHealth                                                                       |
| Tafsir                  | planned (Phase 4)         | —                            | TafsirWork, TafsirEntry (verse range)                                                            |
| Hadith                  | planned (Phase 4)         | —                            | HadithCollection, Book, Chapter, Hadith, HadithVariant, Isnad, Narrator, HadithGrading, Sharh    |
| Fiqh                    | planned (Phase 4)         | —                            | FiqhTopic, Issue, SchoolOfThought, Position (with RulingStanding), FatwaReference                |
| Aqeedah, Seerah, People | planned (Phase 4)         | —                            | Article (ContentItem), Scholar, Book, Event, Place                                               |
| Adhkar                  | planned (Phase 4)         | —                            | Supplication, SupplicationSource, Grading                                                        |
| Learning                | planned (Phase 5)         | —                            | LearningPath, Course, Lesson, Quiz, Flashcard, UserProgress                                      |
| User data               | planned (with accounts)   | —                            | Bookmark, Playlist, ReadingHistory, ListeningEvent                                               |

```mermaid
classDiagram
  class Source { id; kind; title; licenseStatus; licenseNote; retrievedAt; verifiedAt }
  class QuranEdition { id; kind: script|translation; language; transforms }
  class Surah { number; nameArabic; revelationPlace; versesCount; pages }
  class Ayah { id 1..6236; surah; ayah; juz; hizb; rub; page; sajdah }
  class AyahText { text (as received) }
  class Reciter { id; nameAr; nameEn }
  class Recitation { id; server; surahCount }
  class Riwayah { id; nameAr; nameEn }
  class ContentItem { type; slug; language; status; nature }
  class ContentVersion { version; title; body }
  class EntityRelationship { subject; predicate; object }
  Source "1" <-- "*" QuranEdition
  Source "1" <-- "*" Ayah
  Surah "1" *-- "*" Ayah
  Ayah "1" *-- "*" AyahText
  QuranEdition "1" <-- "*" AyahText
  Reciter "1" *-- "*" Recitation
  Riwayah "1" <-- "*" Recitation
  Recitation "*" --> "*" Surah : available
  ContentItem "1" *-- "*" ContentVersion
  ContentItem "*" --> "*" Source : content_sources
  EntityRelationship --> Source : cites
```

## Invariants

- **Quran:** 114 surahs, 6,236 verses (Hafs 'an 'Asim, Kufan count); verses contiguous per surah; juz 1–30, hizb 1–60, quarter 1–240 and page 1–604 non-decreasing; stored text contains Arabic letters only (no Latin, no markup). Enforced by `verifyQuranDataset` at import, build, seed and in tests.
- **Text immutability:** no code path writes normalized text into `ayah_texts`; search uses separate index rows.
- **Hadith (when built):** a hadith may have several gradings, each attributed to a named grader; a grading is never stored without its authority (brief §5.2).
- **Fiqh (when built):** every position carries a `RulingStanding` (consensus, majority, school position, individual opinion, contemporary fatwa, refer to a scholar) and its sources (brief §5.5).
- **Relationships:** every knowledge-graph edge cites a source (`entity_relationships.source_id NOT NULL`).
