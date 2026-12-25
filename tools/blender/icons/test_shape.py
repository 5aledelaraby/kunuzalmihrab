"""A plain rounded cube: the quick check that Blender runs. Not an icon of the site."""
import icon_kit as k

VIEW, CENTER = 3.6, (0, 0, 1)


def build(m):
    k.turn([k.box((1.8, 1.8, 1.8), (0, 0, 0.9), m["main"], 0.2)], -30)
