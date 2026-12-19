#!/bin/bash
# Mezcla voces (voces/lNN.wav) + música/SFX (sfx_ep1.wav) sobre episode1-silent.mp4
set -e
cd "$(dirname "$0")"
STARTS=(0.3 3.5 9.5 13.5 21.0 22.8 24.8 27.3 29.8 32.0 36.5 41.0 43.8 47.0 58.5 62.5 66.5 68.45 73.0)
inputs=(-i episode1-silent.mp4 -i sfx_ep1.wav); filt="[1:a]volume=0.6[bg];"; mixin="[bg]"; n=2
for i in "${!STARTS[@]}"; do
  f=$(printf "voces/l%02d.wav" $((i+1))); [ -f "$f" ] || continue
  ms=$(python3 -c "print(int(${STARTS[$i]}*1000))")
  inputs+=(-i "$f"); filt+="[$n:a]loudnorm=I=-16:TP=-2,aresample=44100,adelay=${ms}|${ms}[v$n];"; mixin+="[v$n]"; n=$((n+1))
done
filt+="${mixin}amix=inputs=$((n-1)):normalize=0:duration=first,alimiter=limit=0.95[a]"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "$filt" -map 0:v -map "[a]" -vf "vignette=PI/4.5" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest episodio1-lo-de-siempre.mp4
echo "voces: $((n-2))"
