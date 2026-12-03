"""python3 tools/stagegeo/test_roundtrip.py: re-pack SS1-SS4's decoded data with geopack.py and compare with the files"""
import json, subprocess, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import geopack as gp
here = os.path.dirname(os.path.abspath(__file__)); bad = 0
for n in (1, 2, 3, 4):
    D = json.loads(subprocess.check_output(['node', os.path.join(here, 'dump.mjs'), str(n)]))
    G = D['G']; ok = {}
    ok['rh'] = gp.pack_rh_int(D['rh']) == G['rh']
    ok['prof'] = gp.pack_prof_int(D['prof']) == G['prof']['v']
    ok['grid'] = [gp.pack_grid_row(j, i0, d) for j, i0, d in D['grid']] == G['grid']['rows']
    ok['can'] = [gp.pack_can_row(j, i0, s) for j, i0, s in D['can']] == G['can']['rows']
    ok['cover'] = [gp.pack_cover_row(j, i0, a) for j, i0, a in D['cover']] == G['cover']['rows']
    ok['trees'] = gp.pack_trees_int(D['trees']) == G['trees']
    ok['unpack'] = gp.unpack_ints(G['rh'])[:50] == gp.deltas(D['rh'])[:50]
    print('SS%d' % n, ' '.join('%s %s' % (k, 'ok' if v else 'DIFF') for k, v in ok.items()))
    bad += sum(1 for v in ok.values() if not v)
sys.exit(1 if bad else 0)
