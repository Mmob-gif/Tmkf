#!/bin/bash
# setup.sh <project dir> <9x16|16x9>: copies this skill's engine (web, tools, audio, fonts) into a new project. Fully self-contained.
set -e
ENG="$(cd "$(dirname "$0")/.." && pwd)"; DST="${1:?usage: setup.sh <project> <9x16|16x9>}"; AR="${2:-9x16}"
mkdir -p "$DST"/{web,work,stills,frames,out,audio}
cp -rn "$ENG"/web/* "$DST/web/" 2>/dev/null || true
cp "$ENG"/tools/{render.mjs,timing.py,finish.sh,preview.sh,motioncheck.py,envelope.py,captions.py,sheet.py,gap.py,visemes.py} "$DST/"
cp -n "$ENG"/audio/* "$DST/audio/" 2>/dev/null || true
echo "const ASPECT = \"$AR\";" > "$DST/web/config.js"
[ -f "$DST/web/env.js" ] || echo "// made by envelope.py" > "$DST/web/env.js"
[ -f "$DST/web/visemes.js" ] || echo "// made by visemes.py" > "$DST/web/visemes.js"
for f in cast objects_story sets world shots; do [ -s "$DST/web/$f.js" ] || echo "// $f.js (project)" > "$DST/web/$f.js"; done
chmod +x "$DST"/*.sh
# fonts for burned-in captions (Baloo 2, bundled; the canvas uses web/fonts + web/fonts.css)
mkdir -p ~/.fonts && cp "$ENG"/fonts_ttf/*.ttf ~/.fonts/ && fc-cache -f >/dev/null 2>&1 || true
# Playwright: use a global install if there is one
cd "$DST"; if [ ! -e node_modules ]; then G=$(npm root -g 2>/dev/null); if [ -d "$G/playwright" ]; then ln -s "$G" node_modules; else echo "Playwright missing: npm i playwright && npx playwright install chromium"; fi; fi
echo "ready: $DST ($AR)"
