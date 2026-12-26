"""The Quran: an open mushaf on its carved stand. The pages carry plain lines only, no imitated text."""

from mushaf import open_mushaf
from shapes import place


def build(c):
    look = dict(page="stone", pages="stone", ink="blue", rim="shade", cover="shade", panel="gold", stand="stone")
    return place(open_mushaf({k: c[v] for k, v in look.items()}, bold=True), turn=(38, 0, 0))
