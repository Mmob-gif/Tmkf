# cues.py (sample): music mood per place + every SFX the world timeline implies (sfx_world.py, made by world_sfx.py)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from sfx_world import SFX_WORLD
F = lambda f: f / 30
MUSIC = [(0.0, 35.4, "mystery", 50, {"button": False}), (35.0, 42.0, "tense", 48, {"button": False}), (41.6, 49.0, "calm", 52, {"button": True})]
SFX = list(SFX_WORLD) + [(F(265), "room_tone", 0.25, 0.0, 26.0)]
