# Stage data tools (Maa- ja Ruumiamet -> src/geo/<id>.js)

Rebuilt 3 Dec 2026 (rally step 64). The step-15 tools (geo4/gen1-3.py) lived only in an old chat archive and were lost; these
do the same job and are now in the repo. Checked:

- `python3 tools/stagegeo/test_roundtrip.py`: geopack.py re-packs SS1-SS4's data byte for byte (rh, prof, grid, can, cover, trees).
- `python3 tools/stagegeo/test_route.py`: the GPX -> road-line matching on a made-up grid (parallel road, spur, wobble).
- `python3 tools/stagegeo/test_build.py`: the whole chain on made-up data along the real SS5 GPX, the samples taken by
  chrome_kit.js itself, the result decoded by the game's own stagegeo.js and checked (frame, heights, ditch, trees, houses,
  L-shaped building, lake / pond, wall, poles, side road, cover). Needs `pip install --break-system-packages pyproj shapely numpy`.

## Files
- `geopack.py`: the packed formats (inverse of stagegeo.js geoDecode), the frame and its quadratic map.
- `route.py`: GPX cleaning (doubled points, gpx.studio spurs) and the route along the ETAK centre lines (Dijkstra, cost = length x
  (1 + (distance to the GPX / 4 m)^2)).
- `gen_stage.py`: `route <dir>` then `build <dir>` (see its header for the input files). ETAK layer / field names are in LAYERS / F
  at the top: they are GUESSES until checked against GetCapabilities on the first real run.
- `chrome_kit.js`: runs in the browser. `SK.caps()`, `SK.fields(layer)`, `SK.etak(bbox, layers)`, `SK.dtm(H)`, `SK.ndsm(S)`,
  `SK.loadTif(url)` + `SK.sample()`, `SK.roofs(list)`, `SK.put(obj)` + `SK.show(i)` (out), `SK.rin` + `SK.take()` (in).
- `unchunk.py`: joins the pieces read with get_page_text back into JSON.

## The run for a new stage (needs Claude in Chrome in Ats's browser; the sandbox cannot reach the Maa-amet servers)
Work dir `stages/<ss>/` with `cfg.json` (id, const, gpx, title, optional `start` [E, N] for a start house).
1. Chrome: open https://gsavalik.envir.ee/geoserver/web/ (or another page of the host), paste chrome_kit.js into javascript_tool.
2. `SK.caps()` -> fix LAYERS in gen_stage.py; `SK.fields(layer)` for each -> fix F (road surface, names, building type, height).
3. `SK.etak([E0-600, N0-600, E1+600, N1+600], [all layers])`, `SK.put(SK.E)`, then for each piece `SK.show(i)` + get_page_text,
   saved as files -> `unchunk.py etak.json ...` -> `gen_stage.py route <dir>` (prints the roads along it; check against the GPX).
4. Send route.json into the page: `SK.rin += '<piece>'` (a few, ~30 KB), `SK.route = SK.take()`.
5. DTM 1 m: find the 1:10 000 sheet numbers (the alus WMS `metainfo` GetFeatureInfo, step 15) and their GeoTIFF links on the
   geoportaal download page; `SK.loadTif(url)` for each; `SK.put(SK.dtm(SK.sample()))` -> pieces -> dtm.json.
   (If geotiff.js from the CDN is blocked on that page, load it on about:blank / another page of the same host.)
6. nDSM 1 m: the 1:2 000 sheets (number = last 3 digits of N km + E km); a fresh `SK.sheets = []`, load them, `SK.put(SK.ndsm(SK.sample()))` -> ndsm.json.
7. Roofs: the building centres from etak.json within 300 m (gen_stage.py can list them) -> `SK.roofs(list)` -> roofs.json.
8. `gen_stage.py build <dir>` -> src/geo/<id>.js + pts.txt; add the stage to stages.js (geo, pts, notes), a test in
   test/stage.test.mjs, look at it (test/stageshots.mjs, test/topshots.mjs next to the aerial photo), perf4.sh.

## Checking the finished stages (step 120)
`W=<work dir>`: `node tools/stagegeo/worlddump.mjs $W/dump`, `python3 tools/stagegeo/verify_fetch.py $W etak` (then `ndsm`, `dtm`, `cir`, `reg`, `lod2`), `python3 tools/stagegeo/verify.py $W`
(the report), `python3 tools/stagegeo/refine.py $W $W/lod2 [ids]` (roofs, tree kinds, ground grid into src/geo). Run refine.py after building a new stage, too.

## Fotoladu's slanted aerial photos (step 121)
fotoladu.maaruum.ee has slanted aerial photos of nearly all of Estonia (Maa-amet open data, name the source; looked at and measured, never put into the game).
In `$W` (the work dir of verify_fetch.py; `lod2/` in it), all scripts in `foto/`: `flist.py` (which photos exist along each stage -> foto.json), `pick.py` / `round2.py` / `round3.py`
(which to use -> sel*.json), `runpose.py 0|1 [sel.json]` (two workers: downloads them and finds where each was taken from, `pose.py`: 17 of 20 to 1 of 3 succeed, spring photos best),
`colours.py <id>` (every wall in every photo -> col_<id>.json; `walls.py`, `vote.py`), then `python3 tools/stagegeo/paint.py $W` puts colours, storeys and plaster into src/geo.
`python3 tools/stagegeo/land.py $W` = fields and crops, ponds, rivers, streams, yards, sports grounds. Run refine.py, land.py, paint.py in this order after building a stage.
To look: `airviews.py <id> 900`, `airgame.mjs <id>`, `airsheet.py <id>` = the photo beside the game from the same side; `zoom.py E N out.jpg [metres]` = one place on every photo; `surf.py` = road surface by colour.
A photo's listed point is the middle of its view; the time in its file name is local summer time.
