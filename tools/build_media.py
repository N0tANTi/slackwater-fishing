"""Run in Blender background to regenerate every game asset from source."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from boat import hull, fisher, oar
from lagoon import lagoon, winter_fish
from sound import soundscape
from otter import companion
from ripple import ripple_map

hull()
oar()
for pose in ("rest", "cast", "hold", "row"):
    fisher(pose)

winter_fish("smelt", "719594", "a8c8c7", "ecedda", "97aaa1")
winter_fish("char", "4b6d66", "85958a", "e4d5b5", "bd8663")
winter_fish("yamame", "688388", "bdc6b6", "efdec7", "bb9683")
companion()
ripple_map()
lagoon()
soundscape()
