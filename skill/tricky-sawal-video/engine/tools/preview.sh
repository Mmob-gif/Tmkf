#!/bin/bash
# preview.sh <first_frame> <last_frame> <name>: quick chapter preview with the voice slice (no music/SFX yet) -> out/<name>.mp4
set -e
cd "$(dirname "$0")"
A=$1; B=$2; NAME=${3:-preview}; mkdir -p out
V=$(ls voice.* | head -1)
ffmpeg -y -v error -framerate 30 -start_number $A -i frames/f%04d.jpg \
  -ss $(python3 -c "print($A/30)") -i "$V" \
  -map 0:v:0 -map 1:a:0 -frames:v $((B - A + 1)) -t $(python3 -c "print(($B-$A+1)/30)") \
  -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k "out/$NAME.mp4"
echo "wrote out/$NAME.mp4"
