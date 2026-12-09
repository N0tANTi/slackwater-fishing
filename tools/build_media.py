"""Run in Blender background to regenerate every game asset from source."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from boat import hull, oar
from angler import build_angler
from geometry import rng
from lagoon import lagoon, winter_fish
from sound import soundscape
from dog import build_dog
from ripple import ripple_map

hull()
oar()
# Freeze the original winter basin's random stream independently of the actor mesh.
rng.seed(6174)
for _ in range(27635):
    rng.random()

winter_fish("smelt", "719594", "a8c8c7", "ecedda", "97aaa1")
winter_fish("char", "4b6d66", "85958a", "e4d5b5", "bd8663")
winter_fish("yamame", "688388", "bdc6b6", "efdec7", "bb9683")
# Preserve the established basin and lakebed when companion geometry changes.
for _ in range(1756):
    rng.random()
ripple_map()
lagoon()
soundscape()
build_angler()
build_dog()
