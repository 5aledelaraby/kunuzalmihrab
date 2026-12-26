# The site's own section icons, in emerald and white

On 26 Dec 2026 the owner kept the drawings that the site already uses and asked for the logo and icons on an emerald ground. This folder holds the 35 section icons for that, 160 px like today's, each about as heavy as the one it replaces.

- `made/emerald-page/`: for the emerald home page. Green bodies are white stone; small green details that sit on cream or inside a gold frame are the page's own emerald.
- `made/white-page/`: for white, beige and dark pages, where white icons would fade. Only the green changed, to the same emerald.

Gold, cream, wood, skin and the black Kaaba are untouched (for the dark page the Kaaba has a thin light just outside its edges, which white hides), and the grounds are transparent. Nothing here is on the site: the pictures wait for the owner's word.

## Drawn again, in the same look

| Icon    | Why                                                                                 |
| ------- | ----------------------------------------------------------------------------------- |
| hijri   | The site uses a blue calendar from another set                                      |
| contact | The site uses a pale violet envelope from another set                               |
| books   | The site shows the same picture as for the encyclopedia; it is a small bookcase now |
| home    | The old picture has a rough edge and a brighter green than the rest                 |

## Making them again

- `recolour_pack.py LOOK OUT PICTURE...` colours the pictures (`stone` or `emerald`). It needs Pillow, numpy and scipy, and the pack's 384 px PNG files, which are not in the repository.
- `match.py NAME OUT [--stone] [--draft] [--blend]` draws the four new ones in Blender (bpy). With `--stone` they are ready for the emerald page; without it they are in the pack's green, to be coloured with the rest by `recolour_pack.py emerald`.
- `blend/` holds the four scenes, saved with Blender 4.2.

## Sizes

| Icon              | On the site today, KB | For the emerald page, KB | For white pages, KB |
| ----------------- | --------------------: | -----------------------: | ------------------: |
| adhkar            |                   8.1 |                      8.0 |                 7.9 |
| books             |                   7.1 |                      7.6 |                 7.7 |
| contact           |                   1.3 |                      6.3 |                 6.3 |
| encyclopedia      |                   7.1 |                      6.8 |                 6.9 |
| explore           |                   7.2 |                      7.0 |                 7.0 |
| guides-articles   |                   8.1 |                      8.0 |                 7.9 |
| hadith            |                   6.5 |                      6.5 |                 6.4 |
| hijri             |                   3.6 |                      8.0 |                 7.9 |
| hizb              |                   5.8 |                      5.7 |                 5.7 |
| home              |                   5.0 |                      7.9 |                 7.8 |
| install-app       |                   5.5 |                      5.5 |                 5.4 |
| juz               |                   7.6 |                      7.4 |                 7.4 |
| khatmah           |                   7.2 |                      7.2 |                 7.0 |
| memorisation      |                   7.0 |                      6.9 |                 6.8 |
| memorisation-test |                   7.1 |                      7.0 |                 6.9 |
| mushaf            |                   6.0 |                      5.9 |                 6.0 |
| my-library        |                   6.5 |                      6.4 |                 6.3 |
| names-of-allah    |                   7.1 |                      7.1 |                 6.8 |
| prayer-times      |                   7.6 |                      7.3 |                 7.4 |
| qibla             |                   6.6 |                      6.6 |                 6.5 |
| quran             |                   7.9 |                      7.6 |                 7.7 |
| quran-radio       |                   8.2 |                      8.1 |                 8.2 |
| quran-stories     |                   7.7 |                      7.6 |                 7.6 |
| quran-topics      |                   7.4 |                      7.2 |                 7.3 |
| rabbana           |                   7.8 |                      7.7 |                 7.7 |
| reciters          |                   6.5 |                      6.4 |                 6.5 |
| sajdah            |                   7.4 |                      7.3 |                 7.4 |
| saved-verses      |                   6.3 |                      6.2 |                 6.3 |
| search            |                   6.9 |                      6.8 |                 6.9 |
| sources           |                   7.6 |                      7.4 |                 7.4 |
| surah-index       |                   5.9 |                      5.9 |                 5.7 |
| tajweed-lessons   |                   7.0 |                      6.8 |                 6.8 |
| tajweed-practice  |                   7.6 |                      7.5 |                 7.5 |
| tajweed-quiz      |                   6.6 |                      6.5 |                 6.6 |
| verse-video       |                   4.9 |                      4.8 |                 4.9 |
| all 35            |                 233.8 |                    242.9 |               242.4 |
