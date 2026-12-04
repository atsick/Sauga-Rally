# SS5 Metsküla - Kildu: pre-work notes (3 Dec 2026, rally step 64)

Source: Ats's GPX (`ss5.gpx`, gpx.studio, 142 points) and a screen recording (175 s: Street View June 2011 to 141 s, then a
satellite run-down of the forest part to the end). Not yet a stage in the game: the map data (Maa- ja Ruumiamet) still has to be
fetched in his Chrome (see tools/stagegeo/README.md).

## The route (GPX, cleaned)
- 142 raw points -> 136: three gpx.studio spurs dropped (7.4 m and 21.1 m at 58.4376 N 25.3845 E, 14.8 m at 58.4164 N 25.3430 E).
- 11.51 km. Box in L-EST97: E 577 550 - 584 314, N 6 473 946 - 6 479 003.
- START: 58.442639 N 25.443896 E, at the junction with the Viljandi - Suure-Jaani road in Vastemõisa, where SS4 finishes
  (SS4's box reaches E 583 500 / N 6 478 000).
- FINISH: 58.398911 N 25.339047 E = SS1's first point (58.398924 N 25.339050 E), the start house at Kildu. So SS5 ends where SS1
  begins: the rally can run round in a loop. SS1's data box (E 577 450 - 582 800, N 6 469 150 - 6 474 600) covers the last ~1 km.
- Corners from the GPX (distance along it): 3 194 m left 86 deg; 6 184 m right 81 deg; 8 693 m left 93 deg; 10 956 m left 38 deg;
  11 357 m right 121 deg (a near-hairpin); 11 454 m left 64 deg, then 60 m to the house.
- Legs: 0 - 3.2 km west-north-west (Valassaare tee, then Vastemõisa - Valassaare tee); 3.2 - 6.2 km south; 6.2 - 8.7 km west;
  8.7 - 11.0 km south through the forest; then east and the hook to the house.

## Street View (June 2011), what it shows (left / right as driven)
- 0 s: the junction on the two-lane Viljandi - Suure-Jaani road (dashed centre line, a grass island, bus stop, parked cars).
- 3-15 s, Valassaare tee 1-5, Vastemõisa: ASPHALT, narrow village street; old manor stone buildings (a big stone hall left at
  ~14 s, red-roofed outbuildings), houses in gardens, big leafy trees, a low stone wall, cars parked by the road.
- ~24-27 s: the asphalt ends at the village edge (a gravel road forks left); GRAVEL from here on.
- 27-60 s, Vastemõisa - Valassaare tee: wide open fields both sides, a wooden power line along the road, ditches, single bushes.
- 60-90 s (Lemmakõnnu): fields with forest edges coming close on the right, then forest both sides for a stretch.
- 90-141 s, Metsküla - Kildu (Lemmakõnnu, then Ivaski): long gravel straights through fields, forest strips, a transformer pole
  with a farm at ~102 s right, a LONG WHITE FARM BUILDING left at ~129 s, a water-filled ditch right at ~122 s, farm-road
  crossings; Street View ends at 141 s at a crossroads with a grass triangle and big trees, a wooden fence along the right.
- 141-175 s, satellite only (no Street View): the last part runs on forest roads through dense mixed forest (spruce / birch),
  clearings and young plantations, then fields at the end by the house.

## Decided by Ats (4 Dec)
- SS5 is a NIGHT stage (after SS4's sunset).
- The finish line is just before the start house and its gates at Kildu: the exact spot where SS1 starts.

## Data without the browser (4 Dec): files Ats downloads himself and attaches
- ETAK, two WFS links (bbox E 576 950 - 584 914, N 6 473 346 - 6 479 603, EPSG:3301, GeoJSON), saved as etak1.json / etak2.json:
  roads, buildings, fences, power lines, water | yards, fields, open land, woods, wetland, other cover, peat.
  gen_stage.py load_etak() splits them by the feature id prefix.
- DTM 1 m GeoTIFF, 1:10 000 sheets 53774, 53783, 53772 (sheet numbers computed from L-EST97: check on the web map).
- nDSM 1 m: the same sheets if the page takes 1:10 000 numbers, else the 25 1 km sheets within 350 m of the route:
  473577 473578 474577 474578 475577 475578 475579 475580 476577 476578 476579 476580 477579 477580 477581
  478580 478581 478582 478583 478584 479580 479581 479582 479583 479584

## To decide with the map data
- surfaces: ETAK `teekate` along the route; Street View says asphalt only in Vastemõisa village (~0.5-0.8 km), gravel after.
- villages for the labels: Vastemõisa (start), Lemmakõnnu, Metsküla, Ivaski, Kildu (finish).
- zones (tree kinds), crowds, marshals, splits, the finish line (before the house drive?), time of day.
