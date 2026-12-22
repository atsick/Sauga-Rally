// Switches for the performance work, read from the URL so old and new can be compared on the same machine.
//   ?perf=old        everything below off at once (the renderer as it was before the performance pass)
//   ?post=0          old post-processing chain (EffectComposer: bloom, output, grade as three separate full-screen passes)
//   ?hdr=16          16-bit float scene buffer instead of the packed 11/11/10-bit one
//   ?dres=0          no adaptive resolution;  ?fps=N  the frame rate it defends (default 30);  ?minres=0.6  lowest render scale
//   ?trees=0         old trees (every cell a merged mesh, cones in the distance)
//   ?wind=0          no sway in the trees
//   ?mtrees=0        (rally) the procedural trees on the stages instead of the tree models (step 34)
//   ?grass=0         old grass (same density at every distance)
//   ?stream=0        old streaming (scan every frame, build whole cells in one go)
//   ?interp=0        no render extrapolation between physics steps, no frame-time snapping
//   ?shadow=0        old shadows (no texel snapping, full-detail casters)
//   ?cull=0          roadside props, poles and houses as single world-wide meshes again
//   ?carlod=0        traffic cars keep every small part at any distance, and small parts of all cars cast shadows again
//   ?sky=0           sky drawn first again (shaded on every pixel, also the ones the land then covers)
//   ?mirror=0 / 1    rear-view mirror off / on whatever was saved;  ?mirrorn=N  the mirror is redrawn every Nth frame (default 3 on Low, 2 otherwise)
const p = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
const old = p.get('perf') === 'old';
const on = (k) => { const v = p.get(k); return v === null ? !old : !(v === '0' || v === 'old' || v === 'off'); };
export const FLAGS = {
  old, post: on('post'), hdr11: p.get('hdr') === null ? !old : p.get('hdr') !== '16', dres: on('dres'), fps: Math.max(10, Number(p.get('fps')) || 30), minRes: Math.min(1, Math.max(0.4, Number(p.get('minres')) || 0.6)),
  trees: on('trees'), mtrees: on('mtrees'), wind: on('wind'), grass: on('grass'), stream: on('stream'), interp: on('interp'), shadow: on('shadow'), cull: on('cull'), sky: on('sky'), carlod: on('carlod'),
  bench: p.get('bench') !== null && p.get('bench') !== '0',
  mirror: p.get('mirror') === null ? null : !(p.get('mirror') === '0' || p.get('mirror') === 'off'), mirrorN: Math.max(0, Math.min(8, Math.floor(Number(p.get('mirrorn')) || 0))),
};
// Things the rear-view mirror shows carry this layer as well as layer 0. The main camera only looks at layer 0, so nothing changes for it.
export const MIRROR_LAYER = 2, MIRROR_MASK = 1 << MIRROR_LAYER;
export const GARAGE_LAYER = 3; // (the rally menus' hall and the ceremony: garage.js, podium.js)
export const flagSummary = () => Object.keys(FLAGS).filter((k) => typeof FLAGS[k] === 'boolean' && k !== 'old' && k !== 'bench').map((k) => k + (FLAGS[k] ? '+' : '-')).join(' ');
