#!/bin/sh
# Rebuild Old Blue from source: picture (60 fps, 1080x1920), score + foley + voice mix, master to -14 LUFS.
# Needs the Lemo-Opuscar library (setup.sh deps music) and ffmpeg 7+ on PATH.
LIB=/tmp/claude-0/s/484366408645/scratchpad/ext/lemo-opuscar
set -e
P="$(cd "$(dirname "$0")" && pwd)"
cd "$LIB"
node core/render/events.mjs "$P" --size 1080x1920
.venv/bin/python "$P/audio/mix.py" "$LIB"
node core/render/video.mjs "$P" --fps 60 --workers 4 --size 1080x1920 --out "$P/out/video.mp4"
sh core/render/mux.sh "$P/out/video.mp4" "$P/audio/mix.wav" "$P/oldblue.mp4" 60
(cd "$P" && node make_srt.mjs)
