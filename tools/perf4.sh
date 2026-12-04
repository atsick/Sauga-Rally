# Low preset, all four stages: draw calls, triangles (main + shadows + mirror), CPU ms, programs, geometry MB, texture MB.
# usage: bash tools/perf4.sh dist/gravel-road-rally.html   (needs puppeteer-core and Chrome at /usr/bin/google-chrome)
f=$1; for s in ${STAGES_PERF:-0 1 2 3 4}; do echo "SS$((s+1)) $(node test/perf.mjs $f low "weather=sun&car=ridgeN&stage=$s" 2>&1 | grep '^low {' | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const o=JSON.parse(d.slice(4));console.log(o.calls,o.tris,"cpu",o.mainCpuMs,"prog",o.programs,"geo",o.geoMB,"tex",o.texMB)})')"; done
