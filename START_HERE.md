# START HERE: Sauga Rally (Gravel Road Rally), for a new chat

Read this first, then the end of `NOTES.md` (the last few `## Rally step` sections and the `## NEXT` line). Nothing needs to be uploaded: the code is on GitHub.

## Map data (since step 71)

The sandbox can reach the Maa-amet services itself (Ats allowed gsavalik.envir.ee, geoportaal.maaruum.ee, geoportaal.maaamet.ee, kaart.maaamet.ee): no browser needed. `tools/stagegeo/README.md` + NOTES 'Rally step 71' have the exact calls (ETAK WFS, the LiDAR sheet search, the orthophoto WMS).

## Where everything is

- **Code:** GitHub `atsick/Sauga-Rally`, branch `main` (the git remote is lowercase `atsick/sauga-rally`; both work).
- **Play:** https://atsick.github.io/Sauga-Rally/ (GitHub Pages serves `play/gravel-road-rally.html`; it can lag a few minutes after a push and the browser may cache it). Ats plays it on his MacBook Pro 2015 in Chrome/Safari, mostly on the **Low** preset.
- **Development log:** `NOTES.md` in the repo (also copied into this Project as `NOTES.md`): every step, why, the numbers, what was not checked, and a `## NEXT:` line.
- **State now:** step 76 (4 Dec 2026): step 75 = wheel effects (a dust plume that glows against a low sun, wet spray, puddles as water with rings and splashes, snow thrown in snow); step 76 = road evolution by the start order (ruts, dirt on asphalt, a drying line; src/roadevo.js). Six stages (SS5 at night, SS6 the 28 km final); SS1 / SS5 / SS6 share one start house, drive and gate; all six stages have village signs, bus stops, field stones, pole transformers and culvert ends from open map data (tools/stagegeo/objects.py -> src/geo/objects.js). The menus read "Version: step 76 · 4 Dec" (`src/version.js`); bump it each step that changes the game.

## Getting the code in a new chat (Claude Code on the web)

1. `add_repo` with owner `atsick`, repo `Sauga-Rally`, access `push`; clone to `/home/claude/sauga-rally`; then `register_repo_root`.
2. `cd /home/claude/sauga-rally && npm i`
3. Build: `node build.mjs` writes `dist/gravel-road-rally.html` (the rally game) and `dist/gravel-road.html` (the older open-world game). Before committing, `cp dist/gravel-road-rally.html play/gravel-road-rally.html` (that is what Pages serves).
4. Unit tests: `node --test test/*.test.mjs` (109 passing at step 76).
5. Performance (the Low preset must not get slower): `bash tools/perf4.sh dist/gravel-road-rally.html`. Step-76 numbers (draw calls / triangles): SS1 104 / 214,920, SS2 144 / 175,101, SS3 137 / 232,036, SS4 119 / 204,785, SS5 96 / 191,478, SS6 114 / 263,045; textures ~130 MB. All six: `STAGES_PERF="0 1 2 3 4 5"` (~12 min; run as two halves of 3 so a call stays under 10 min). `STAGES_PERF="4"` measures one stage.
6. Headless browser: puppeteer-core with `executablePath: '/usr/bin/google-chrome'`, args `--no-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Runs ~10 fps. `tools/headless-example.mjs` is a worked example (load a stage, start, drive by stepping the physics in the page, retire, replay, screenshots). URL params: `?q=low&weather=sun&wchange=none&stage=0..3`. Set `localStorage.rally_radio = 'loop'` (no internet in the sandbox).
7. Commit as `git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit`, push with `git -c push.negotiate=true push origin HEAD:main`, and end commit messages with the attribution lines the session's system reminder gives.

## How Ats wants the work done (his rules)

- He gives a list; do one or two items per step, in his order; plan briefly, then do it. He writes in English, sometimes Estonian.
- **Low preset must not get slower**: measure draw calls and triangles before and after (tools/perf4.sh). Keep the graphics level (no simplifying visuals to save effort). New areas are built lazily / out of view (see the quarry).
- Look at your own screenshots before delivering (headless), but do not send him screenshots unless he asks.
- At the end of each step: 3-5 lines on what changed, the performance numbers, what was NOT checked, the HTML file (send `play/gravel-road-rally.html`), push to GitHub, a `## Rally step N DONE` section in NOTES.md with a new `## NEXT:` line (the old one kept below as "(older) NEXT"), and update the Project's `NOTES.md` (Projects tool, `project_write` path `NOTES.md` with `local_path` = the repo file; read it first with `project_read` in a new chat).
- The open-world game (`gravel-road.html`) must keep driving as before: rally-only changes are gated by `RALLY` in main.js.
- **Handling:** do not change car.js / tire.js without his OK. The rally car is the step-38 car ('classic', `HANDLING_CLASSIC` in car.js + the old tyre shapes) with **his own setup as the standard** (`ATS_SETUP` / `ATS_MU` in main.js: grip 1.35, gravel grip 0.86, steering assist 0.7, yaw stability 1.4, high-speed grip 0.32 ...). The step 39-47 car is 'Planted' (Car setup > Handling). LESSON (steps 39-54): when he says the handling feels different, first ask for screenshots of Esc > Car setup (Simple + Advanced): the setup is saved per browser address (the GitHub link and downloaded files have different saved setups).

## The code, by file (src/)

- `main.js` (1220 lines): everything wired together: the frame loop (fixed 1/240 s physics), camera, input, damage events, stagecare, tyres, the HUD, car setup sliders and the saved setup (`rally_tune_v1`, `rev: 54`, reset once for older saves), `HANDLING`, the replay hookup, breakables (`knock`), the jump meter, the quarry (`carWorld` = the world the car drives on, `enterQuarry` / `leaveQuarry`, the tunnel `gate`), `window.__game` (debug API used by every test).
- `rally.js` (1072): the rally flow and all its pages: main menu (Continue / Rally / Single stage / Free drive / ...), season, car, service, grid, countdown, run, done, results; states `ready count run done free`; `retire()` and the WRECKED card; the free drive (`freeDrive`, `endFree`, `freeRoam` from the main menu); difficulty, rivals' times, pace notes on/off, save / continue (`rally_event_save_v1`), Super Rally.
- `car.js` (442): the physics (Pacejka-like tyres in `tire.js`, suspension, AWD diff, ABS, damage, dents, parts). `collideCircle(x, z, r, y)` gets the body's bottom (jumping over things, step 59).
- `world.js` (852): terrain `heightAt` (incl. `bumps`: jumps and kickers), surfaces, the stage road, side tracks (`addTrack`), trees per cell, houses, colliders with tops, the **hidden jumps** (`hiddenJumps`, step 61) and the **quarry tunnel path** (`quarryGate`, step 62).
- `stages.js` + `stagegeo.js` + `src/geo/sauga1-6.js`: the six stages from open map data (SS1 Uru, SS2 Kõidama, SS3 Suure-Jaani, SS4 Vastemõisa, SS5 Metsküla-Kildu at night, SS6 the 28 km final to Suure-Jaani).
- `scene.js` (980), `foliage.js` (1024: trees, grass, verges, the snapped-tree fall and `treeReplay`), `houses.js`, `textures.js`, `post.js`, `mirror.js`, `fx.js` (dust, skids, sparks), `audio.js`, `music.js`, `radio.js` (5 stations).
- `stagefx.js` (613): stage furniture, crowds, tape, banners, hero moments (hairpin crowd, fords, hidden crest); `people.js` / `figures.js` (spectators; they jump aside from the car in the shader, step 58).
- `carmesh.js` (2015) / `carglb.js`: the cars' looks (dents, parts, dirt), `redent()` for the replay.
- `replay.js`: recording at 30 Hz, playback with a director (step 66: roadside, tracking, helicopter, FPV drone, onboard; C cycles), damage / crashes / trees / knocked props as they happened.
- `breakage.js` (step 63): tail lamps, side windows, mudflaps breaking (extra car.parts, outside car.js); carglb.js folds broken lamps / flaps away in the shader and throws a loose copy.
- `breakables.js`: posts and tape (and quarry barrels / fences) that the car knocks over: folds their triangles out of merged meshes, debris flies.
- `quarry.js`: **Vana karjäär**, the secret limestone quarry (step 62), built on first entry 40 km off; `buildGate` = the stage-side tunnel and barrier.
- `pacenotes.js`, `faults.js` (mechanical trouble), `rivals.js` (difficulty, crews, road sweeping), `weather.js`, `tyres.js`, `stagecare.js` (softer damage on stage edges, auto-stop at the finish), `hud.js`, `menu.js` (Esc menu: Car setup, Settings, Radio), `garage.js`, `version.js`.
- Open-world only: `traffic.js`, `police.js`, `chase.js`, `places.js`, `adverts.js`.

## Browser storage (why two copies of the game can feel different)

localStorage: `rally_tune_v1` (car setup), `rally_tune_mode`, `rally_handling`, `rally_jumps_v1` (jump records per stage + 'QUARRY'), `rally_hidden_v1` (hidden jumps found), `rally_event_save_v1`, `rally_diff`, `rally_pace`, `rally_radio*`, `rally_body`, `rally_tyre`, `rally_spares`, `rally_season`, `rally_mirror`, `rally_music`, `rally_stars_v1`, `rally_records_epoch`. sessionStorage: `rally_event_v1`, `rally_page`, `rally_freeroam`.

## What the game has now (short)

Six stages from real map data (SS5 at night, SS6 the 28 km final); 12 crews with personalities and four difficulties; weather that changes, tyres, spares, service park, repairs; damage, dents, faults, retiring only after a huge crash (step 55 lines) with **Drive on for fun** afterwards (no clock, F repairs free); pace notes; save and continue; road sweeping; hero moments; **replay** with TV cameras; 5 radio stations; posts and tape that break; spectators who jump aside; jump over trees/houses; **jump meter** with records; **hidden jumps** (2-3 per stage); **Free drive** on the main menu; **the old quarry** through a tunnel on every stage (SUUR HÜPE, VEEHÜPE, the bowl, the ash hill, the drowned prison, VÄLJAPÄÄS signs out).

## Next (as of step 76)

His playtest of 75-76. Then: two rallies with championship points (25-17-15-12-10-8-6-4-2-1, Super Sunday 5-4-3-2-1, Power Stage 5-4-3-2-1), the Tartu rally (5 stages: in town, Raadi, Kõrveküla, Vahi, Lähte; needs his GPX + videos), the yellow Solar replaced (his model). `tools/fxshots.mjs` puts the car anywhere on a stage in any weather and takes stills (chase / behind / side / low / ahead cameras).

## (older) Next as of step 74

His playtest of 71-74. Then his list (4 Dec): (1) step 75: dust behind the car, rain spray, puddles as real water, snow particles (not grass) in snow; (2) road evolution (dirt on asphalt, a drying line, visible line and ruts; the start order and gravel sweeping exist since step 50); then two rallies with championship points (25-17-15-12-10-8-6-4-2-1, Super Sunday 5-4-3-2-1, Power Stage 5-4-3-2-1), the Tartu rally (5 stages: in town, Raadi, Kõrveküla, Vahi, Lähte; needs his GPX + videos), the yellow Solar replaced (his model). Speed-limit signs only from his videos or his word (no open register).

## (older) Next as of step 73

His playtest of 71-73. Offered: signs for SS1-SS4 (same tool), speed signs from his videos, culverts / stones / transformers. Then his list (4 Dec): (1) dust / rain spray / realistic puddles + snow particles, (2) road evolution (dirt on asphalt, a drying line, visible line and ruts; the start order and gravel sweeping exist since step 50), then two rallies with championship points (25-17-15-12-10-8-6-4-2-1, Super Sunday 5-4-3-2-1, Power Stage 5-4-3-2-1), the Tartu rally (5 stages: in town, Raadi, Kõrveküla, Vahi, Lähte), the yellow Solar replaced.

## (older) Next as of step 62

His playtest of steps 59-62. Ideas offered and not yet chosen: things to find (hay bales, a gold elk), the stages' own jumps with a marshal's distance board, a ghost car, drift points, cones, photo mode. Open questions: should closing the browser mid-stage cost time; the spare-wheel cost. Later: championship points (25-18-15... + Power Stage 5-4-3-2-1), a second rally with a different character, a rally-day structure (tyre-only zones, 45-min overnight service).

Older Project docs: `claude/HANDOFF_SS4.md` is from step 13 (25 Nov) and out of date; `claude/CAR_MODELS_SHORTLIST.md` is the car-model research of 28 Nov.
