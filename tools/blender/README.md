# Pictures made with Blender

The icons of the site's sections, the home page's picture and the share card of each surah, in the look of the site's
logo: carved white matte stone on a blue ground, with one touch of gold. All of them are still pictures; no 3D runs on the site. Everything is made by scripts, with no
Blender window; the `.blend` files in `blend/` are saved by them (from 4.2, so that 4.2 and newer open them). It renders
with Cycles on the CPU: a finished icon takes about 20 seconds on 4 cores.

| File                                    | What it does                                                                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `palette.py`                            | every colour, in one place                                                                                                          |
| `icon_kit.py`                           | the shared studio: simple shapes, and `relief()`, which mounts every icon on its ground with the same camera, light, size and depth |
| `real_kit.py`                           | the materials (stone, gold, the blue ground, plaster) and turned shapes                                                             |
| `shapes.py`, `volumes.py`, `mushaf.py`  | the logo's mihrab outline, ticks, pens and lines; books; the open mushaf                                                            |
| `icons/NAME.py`                         | one icon: `build(c)` puts the shapes together and returns them                                                                      |
| `make_icon.py`                          | makes one icon and its files, named as the site names them (`prayer_times.py` gives `prayer-times`)                                 |
| `scenes/hero_mihrab.py`, `make_hero.py` | an earlier picture for the home page                                                                                                |
| `cards/make_cards.py`                   | the share card of each surah                                                                                                        |
| `finish.py`                             | the sizes, each under its limit (`make_icon.py` calls it)                                                                           |
| `sizes.py`                              | writes the table in `made/README.md`                                                                                                |
| `blend/`, `made/`                       | the Blender files, and the finished files with a table of their sizes                                                               |
| `requirements.txt`                      | Blender itself (`bpy`, the official Python module) and Pillow, for the finished files                                               |

The carved icons in `icons/` were set aside on 26 Dec 2026: the owner kept the site's own drawings. Those, in emerald and white, are in [`pack/`](pack/README.md).

## Making an icon with Blender

From the repository's folder, without a merge (the files are on the branch too):

```bash
blender -b --python-exit-code 1 -P tools/blender/make_icon.py -- hijri out     # --draft for a quick look
pip install pillow
python3 tools/blender/finish.py out/hijri-render.png out/hijri
```

Blender's own Python has no Pillow, so the first command makes the render and the last one the files below. With
the `bpy` module in place of Blender (`pip install -r tools/blender/requirements.txt`, Python 3.13), one command
does both: `python tools/blender/make_icon.py hijri out`.

| Picture                          | Use                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `NAME.png`                       | 1024 px, transparent round the blue ground                                                 |
| `NAME-512.webp`, `NAME-256.webp` | for the site, each under 40 KB                                                             |
| `NAME.blend`                     | the scene, to open in Blender                                                              |
| `NAME-preview.png`               | large, then at the size of the home page, the tajweed page and the menu, on light and dark |

Tried with the `bpy` module 4.2.0 and 5.3.1, and the pictures look the same. Not tried with the Blender program itself.

## The home page's picture

```bash
blender -b --python-exit-code 1 -P tools/blender/make_hero.py -- out     # about 2 minutes on 4 cores; --draft for a quick look
python3 tools/blender/finish.py hero out/hero-mihrab-render.png out/hero-mihrab
```

1600x900, 800x450 and 400x225, the largest under 120 KB. The right half is calm wall for the text;
`--middle` puts the mihrab in the middle, for words under the picture (`hero-mihrab-middle`).

## The surah cards

```
python3 tools/blender/cards/make_cards.py out data/quran/surahs.json --only 18,36     # without --only: all 114
```

1200x630, each under 120 KB, on the site's emerald with the logo's own stone (`cards/mark.webp`). The card carries the surah's name, number, place and count, and no Quran text. `cards/made/` holds eight samples; the site still shows its earlier cards.

## Making an icon on GitHub

**Actions** > **Blender icon** > **Run workflow** makes the same pictures, for a session that can't run Blender. They
are under **Artifacts** at the bottom of the run's page for 14 days. GitHub shows this button once the workflow is on
`main`.

## Changing the colours

Change them in `palette.py`, then run `make_icon.py` and `make_hero.py` again.

## Adding an icon

1. Copy `icons/hijri.py` to `icons/new_name.py` and change what `build(c)` puts together. Objects stand on `z = 0` and
   face `-Y`. `c` holds the materials: `stone` for the object, `shade` for a second object behind it, `blue`
   for what is cut into it, and `gold` for one part only. The ground, the light and the size come by themselves.
2. Add `new_name` to `options` in `.github/workflows/blender-icon.yml`.
3. Open a pull request. It makes drafts of the icons it adds or changes by itself, with the pictures under **Artifacts**.
   **Run workflow** lists a new icon only after its pull request is merged.

A thin line disappears at 48 to 53 px, so look at `NAME-preview.png` and make thin parts thicker.

## Putting an icon on the site

The workflow only makes pictures. An icon reaches the site when its `.webp` is added to
`apps/website/public/icons/s` and its section in `apps/website/src/lib/section-style.ts` points to it
(`img: "s/name"`), in a pull request that the owner approves.
