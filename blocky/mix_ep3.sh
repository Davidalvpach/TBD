#!/usr/bin/env bash
# Mixes Episode 3 «Un café a la vez»: ElevenLabs voices + music + SFX over the silent render.
set -euo pipefail
cd "$(dirname "$0")"
V=voces_ep3
STARTS=(0.4 3.9 7.6 12.3 14.0 17.0 24.6 30.0 41.6 46.6 51.6)
inputs=(); filters=""; labels=""
for i in "${!STARTS[@]}"; do
  n=$(printf "%02d" $((i + 1)))
  inputs+=(-i "$V/l$n.wav")
  ms=$(python3 -c "print(int(${STARTS[$i]}*1000))")
  filters+="[$((i + 1)):a]loudnorm=I=-16:TP=-2,aresample=44100,adelay=${ms}|${ms}[v$i];"
  labels+="[v$i]"
done
NV=${#STARTS[@]}
M=$((NV + 1)); E=$((NV + 2)); N=$((NV + 3)); C=$((NV + 4))
filters+="${labels}amix=inputs=${NV}:normalize=0,apad=whole_dur=57,asplit=2[vox][vox2];"
filters+="[$M:a]loudnorm=I=-20:TP=-3,aresample=44100,volume=0.55,afade=t=out:st=55.6:d=1.4[mus];"
filters+="[$E:a]aresample=44100,volume=1.6,adelay=11600|11600[eng];"
filters+="[$N:a]aresample=44100,volume=0.9,adelay=31900|31900[nit];"
filters+="[$C:a]aresample=44100,volume=0.45,afade=t=out:st=7:d=3,adelay=39400|39400[crd];"
filters+="[mus][eng][nit][crd]amix=inputs=4:normalize=0[bed];"
filters+="[bed][vox]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=300[duck];"
filters+="[duck][vox2]amix=inputs=2:normalize=0,alimiter=limit=0.9[aout]"
ffmpeg -y -loglevel error -i episode3-silent.mp4 "${inputs[@]}" -i musica_ep3.mp3 -i $V/sfx_engines.mp3 -i $V/sfx_nitro.mp3 -i $V/sfx_crowd.mp3 \
  -filter_complex "$filters" -map 0:v -map "[aout]" -c:v libx264 -preset slow -crf 21 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart \
  episodio3-un-cafe-a-la-vez.mp4
echo "wrote episodio3-un-cafe-a-la-vez.mp4"
