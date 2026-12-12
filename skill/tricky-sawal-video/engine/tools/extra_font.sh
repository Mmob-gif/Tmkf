#!/bin/bash
# extra_font.sh <project dir> <noto script, e.g. bengali|tamil|gurmukhi|arabic>: only for voiceovers in a script Baloo 2 lacks.
set -e
DST="${1:?}"; S="${2:?}"; T=$(mktemp -d); cd "$T"
pip install --break-system-packages -q fonttools brotli >/dev/null 2>&1 || true
npm pack "@fontsource/noto-sans-$S" -q >/dev/null 2>&1 && tar xzf fontsource-*.tgz
for f in package/files/*-$S-700-normal.woff2; do cp "$f" "$DST/web/fonts/"; echo "@font-face{font-family:'Noto Sans';font-weight:700 800;src:url(fonts/$(basename $f)) format('woff2');}" >> "$DST/web/fonts.css"; python3 -c "from fontTools.ttLib import TTFont; f=TTFont('$f'); f.flavor=None; f.save('$HOME/.fonts/NotoSans-$S.ttf')"; done
fc-cache -f >/dev/null; echo "added Noto Sans $S"
