#!/bin/bash
# usage: mix.sh video voice music out duration "sfx1.mp3@delay_ms@vol" ...
V=$1; VO=$2; MU=$3; OUT=$4; DUR=$5; shift 5
inputs="-i $V -i $VO -i $MU"; fc=""; labels=""; i=3
for s in "$@"; do IFS=@ read f d vol <<< "$s"; inputs="$inputs -i $f"
  fc="$fc[$i:a]aresample=48000,aformat=channel_layouts=stereo,volume=$vol,adelay=$d|$d,apad[s$i];"; labels="$labels[s$i]"; i=$((i+1)); done
n=$(( $# + 2 ))
FADE=$(python3 -c "print($DUR-1.5)")
ffmpeg -v error -y $inputs -filter_complex "
[1:a]aresample=48000,aformat=channel_layouts=stereo,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,volume=1.4,apad,asplit=2[vo][vsc];
[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.45,afade=t=out:st=$FADE:d=1.5,apad[mu];
[mu][vsc]sidechaincompress=threshold=0.012:ratio=10:attack=15:release=450:knee=4[mud];
$fc[vo][mud]${labels}amix=inputs=$n:normalize=0:duration=first,atrim=0:$DUR,loudnorm=I=-14:TP=-1.5:LRA=11[aout]" \
 -map 0:v -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -t $DUR $OUT
