# Pictures made with Blender

Icons for the site's sections and the home page's picture. All of them are still pictures; no 3D runs on the site.
The colours come from `packages/design-system/src/tokens.ts` through `palette.py`. Everything is made by
scripts, with no Blender window; the `.blend` files in `blend/` are saved by them
(from 4.2, so that 4.2 and newer open them). It renders with Cycles on the CPU: a finished icon took 33 to 80 seconds on 4 cores.

| File                                    | What it does                                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `icon_kit.py`                           | the shared studio: camera, light, the three materials, and ready shapes                                 |
| `real_kit.py`                           | real-looking materials (leather, paper, brass, lacquer, stone, silk, wire mesh) and the light they need |
| `icons/NAME.py`                         | one icon: `VIEW`, `CENTER` and `build(m)`, which puts the shapes together                               |
| `make_icon.py`                          | makes one icon and its files                                                                            |
| `scenes/hero_mihrab.py`, `make_hero.py` | the home page's picture: the scene, and the command that makes its three sizes                          |
| `palette.py`                            | every colour, taken from the design system's four                                                       |
| `mushaf.py`, `books.py`                 | the open mushaf on its stand, and a leather volume, shared by several pictures                          |
| `blend/`, `made/`                       | the Blender files, and the finished WebP files with a table of their sizes                              |
| `finish.py`                             | the margin, the soft shadow and the sizes (`make_icon.py` calls it)                                     |
| `recolor.py`                            | gives the green parts of an existing icon another colour                                                |
| `requirements.txt`                      | Blender itself (`bpy`, the official Python module) and two picture libraries                            |

## Making an icon with Blender

From the repository's folder, without a merge (the files are on the branch too):

```bash
blender -b --python-exit-code 1 -P tools/blender/make_icon.py -- hijri_calendar out     # --draft for a quick look
pip install numpy pillow
python3 tools/blender/finish.py out/hijri_calendar-render.png out/hijri_calendar
```

Blender's own Python has no Pillow, so the first command makes the render and the last one the files below. With
the `bpy` module in place of Blender (`pip install -r tools/blender/requirements.txt`, Python 3.13), one command
does both: `python tools/blender/make_icon.py hijri_calendar out`.

| Picture                          | Use                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `NAME.png`                       | 1024 px, transparent background                                                            |
| `NAME-512.webp`, `NAME-256.webp` | for the site, each under 40 KB                                                             |
| `NAME.blend`                     | the scene, to open in Blender                                                              |
| `NAME-preview.png`               | large, then at the size of the home page, the tajweed page and the menu, on light and dark |

Tried with the `bpy` module 4.2.0, 4.2.13 LTS and 5.3.1 (the home page's picture and the Quran icon on 4.2.0 and 5.3.1), and the pictures look the same. Not tried with the
Blender program itself.

## The home page's picture

```bash
blender -b --python-exit-code 1 -P tools/blender/make_hero.py -- out     # about 3 minutes on 4 cores; --draft for a quick look
python3 tools/blender/finish.py hero out/hero-mihrab-render.png out/hero-mihrab
```

1600x900, 800x450 and 400x225, the largest under 120 KB. The right half is calm wall for the text;
`--middle` puts the mihrab in the middle, for words beside the picture (`hero-mihrab-middle`).

## Making an icon on GitHub

**Actions** > **Blender icon** > **Run workflow** makes the same pictures, for a session that can't run Blender. They
are under **Artifacts** at the bottom of the run's page for 14 days. GitHub shows this button once the workflow is on
`main`.

## Changing the colours

`palette.py` holds every colour of the five icons of the set and of the home page's picture. When the brand colours
change in the design system, the shades follow them: run `make_icon.py`, `make_hero.py` and `finish.py` again. To try
colours first, put them in `TRY` at the top of that file.

## Adding an icon

In the look of the set so far: `quran`, `prayer_times`, `adhkar_beads`, `hadith_books`, `books_encyclopedia`. The older
`reciters_microphone`, `surah_index` and `hijri_calendar` still have their own angles and colours.

1. Copy `icons/hijri_calendar.py` to `icons/new_name.py` and change what `build(m)` puts together. Objects stand
   on `z = 0` and face `-Y`; `k.set_angle(parts)` at the end turns them to the angle of the set. Set `REAL = True` and take the materials
   from `real_kit.set_materials()`: emerald, jade, ivory, gold and paper.
   `VIEW` is the width of the picture in Blender units and `CENTER` is what the camera looks at.
2. Add `new_name` to `options` in `.github/workflows/blender-icon.yml`.
3. Open a pull request. It makes drafts of the icons it adds or changes by itself, with the pictures under **Artifacts**.
   **Run workflow** lists a new icon only after its pull request is merged.

A thin line disappears at 48 to 53 px, so look at `NAME-preview.png` and make thin parts thicker.

## Putting an icon on the site

The workflow only makes pictures. An icon reaches the site when its `.webp` is added to
`apps/website/public/icons/s` and its section in `apps/website/src/lib/section-style.ts` points to it
(`img: "s/name"`), in a pull request that the owner approves.

## Changing the colour of an existing icon

```bash
python3 tools/blender/recolor.py apps/website/public/icons/s/juz.webp juz-light 176b50
```

It changes the green parts only and doesn't need Blender (numpy and Pillow are enough).
