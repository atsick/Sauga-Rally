#!/bin/bash
# usage: fetch_tiles.sh LAYER E0 N0 E1 N1 STEP OUTDIR
L=$1; E0=$2; N0=$3; E1=$4; N1=$5; S=$6; O=$7; mkdir -p $O
for ((e=E0; e<E1; e+=S)); do for ((n=N0; n<N1; n+=S)); do
 f=$O/${L#etak:}_${e}_${n}.json; [ -s $f ] && continue
 curl -s --max-time 200 "https://gsavalik.envir.ee/geoserver/etak/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=$L&outputFormat=application/json&srsName=EPSG:3301&bbox=$e,$n,$((e+S)),$((n+S))" -o $f &
 while [ $(jobs -r | wc -l) -ge 4 ]; do sleep 0.3; done
done; done; wait
