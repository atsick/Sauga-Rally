# Sauga Rally (Gravel Road Rally)

An offline browser rally game built with three.js, set on real roads in the Estonian countryside. The whole game is one HTML file.

**Play in the browser:** https://atsick.github.io/Sauga-Rally/

**Play offline:** download [`play/gravel-road-rally.html`](play/gravel-road-rally.html) and open it in Chrome or Safari. No install or internet needed.

## What's in it

- **Sauga Rally**: four stages on real routes (SS1 Uru, SS2 Kõidama, SS3 Suure-Jaani, SS4 Vastemõisa), with times added up against 11 rival crews.
- **Seasons and weather**: summer (sun, cloud, rain, which can change during a stage) or winter (snow, ice, slush), with a forecast before each stage.
- **Tyres**: four compounds, wear, punctures, and 0–2 spare wheels with a roadside wheel change.
- **Service park** before every stage: tyre choice, spares, repairs within 30 minutes of service time.
- **Damage**: dents, loose and lost parts, size-dependent crashes into stones and trees.
- Six rally cars, a car setup screen, stage records and rally standings.

## Build

```
npm i
node build.mjs          # -> dist/gravel-road-rally.html (and dist/gravel-road.html, the open-world game)
node --test test/*.test.mjs
```

`NOTES.md` is the full development log: how each part works, the tuning tables and what changed in each step.

## Controls

W / ↑ throttle · S / ↓ brake, reverse · A D / ← → steer · Space handbrake · R back on the road · J change a wheel · M map · C camera · T car setup · Esc pause and settings · arrows, Enter and Backspace in the menus, Tab for the info box.

## Credits

Cars:
- Mini Cooper Mk1 by Ivan_WSK (Sketchfab), CC BY 4.0, modified
- Thunderbolt '96, Sanremo '70, Cheetah '84 and Asti Stradale '89 by Daniel Zhabotinsky (Sketchfab), CC BY 4.0, modified
- Generic Toyama XR Sedan by mk2design (Sketchfab), CC BY 4.0, modified

Trees: 'Gravel Rally tree pack' by deni_spa (Sketchfab), CC BY 4.0, modified; 'Fir Spruce Pine' and 'Fir Douglas Pine' by Qruad (Sketchfab), Sketchfab Standard; 'Low-poly pine trees' by Theocritus (Sketchfab), Sketchfab Standard; 'Spruce tree' by Georgeous (Sketchfab), CC BY 4.0, modified; 'Linden tree' by High Quality Work (Sketchfab), Sketchfab Standard; '5 dead trees' by klara.kacir (Sketchfab), Sketchfab Standard.

People: 'Marshals in W.obj' by Jakasan (Sketchfab), CC BY 4.0, modified.

Rendering: [three.js](https://threejs.org) (MIT). Compression: [fflate](https://github.com/101arrowz/fflate) (MIT).
