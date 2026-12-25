# 3D icons with Blender

Icons for the site's sections, in the look of the pack in `apps/website/public/icons/s`: seen a
little from above, with a soft shadow. Everything is a script, so there is no `.blend` file and no
Blender window. It renders with Cycles on the CPU: a finished icon took 33 to 80 seconds on 4 cores.

| File               | What it does                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `icon_kit.py`      | the shared studio: camera, light, the three materials, and ready shapes                                 |
| `real_kit.py`      | real-looking materials (leather, paper, brass, lacquer, stone, silk, wire mesh) and the light they need |
| `icons/NAME.py`    | one icon: `VIEW`, `CENTER` and `build(m)`, which puts the shapes together                               |
| `make_icon.py`     | makes one icon and its files                                                                            |
| `finish.py`        | the margin, the soft shadow and the sizes (`make_icon.py` calls it)                                     |
| `recolor.py`       | gives the green parts of an existing icon another colour                                                |
| `requirements.txt` | Blender itself (`bpy`, the official Python module) and two picture libraries                            |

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

| Picture            | Use                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `NAME.png`         | 1024 px, transparent background                                                            |
| `NAME.webp`        | 160 px, the size the site uses                                                             |
| `NAME-preview.png` | large, then at the size of the home page, the tajweed page and the menu, on light and dark |

Tried with the `bpy` module 4.2.0, 4.2.13 LTS and 5.3.1, and the pictures look the same. Not tried with the
Blender program itself.

## Making an icon on GitHub

**Actions** > **Blender icon** > **Run workflow** makes the same pictures, for a session that can't run Blender. They
are under **Artifacts** at the bottom of the run's page for 14 days. GitHub shows this button once the workflow is on
`main`.

## Adding an icon

1. Copy `icons/hijri_calendar.py` to `icons/new_name.py` and change what `build(m)` puts together. Objects stand
   on `z = 0` and face `-Y`. The materials are `m["main"]`, `m["deep"]`, `m["gold"]`, `m["cream"]`, `m["cream2"]`.
   For real-looking materials set `REAL = True` and take them from `real_kit.py`.
   `VIEW` is the width of the picture in Blender units and `CENTER` is what the camera looks at.
2. Add `new_name` to `options` in `.github/workflows/blender-icon.yml`.
3. Open a pull request. It makes the icons it adds or changes by itself, with the pictures under **Artifacts**.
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
