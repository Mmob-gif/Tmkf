import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from sfx_world import SFX_WORLD
F = lambda f: f / 30
MUSIC = [(0.0, F(1061), "mystery", 50, {"button": False}), (F(1050), F(1261), "tense", 48, {"button": False}), (F(1250), F(1471), "calm", 55, {"button": True})]
SFX = SFX_WORLD + [(F(0), "night", 0.3, 0.0, F(1061)), (F(400), "room_tone", 0.2, 0.0, F(640))]
