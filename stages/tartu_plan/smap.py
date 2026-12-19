import sys, json, math; sys.path.insert(0,'/home/claude/sauga-rally/tools/stagegeo'); import geopack as gp
from shapely.geometry import LineString, Point
d=sys.argv[1]; EN=json.load(open(d+'/route.json'))['EN']; R=LineString(EN)
pts=json.load(open('/tmp/_p.json')) if False else [json.loads(l.strip().rstrip(',')) for l in open(d+'/pts.txt') if l.strip()]
la0,lo0=pts[0][0],pts[0][1]
xz=[gp.game_xz(p[0],p[1],la0,lo0) for p in pts]; s=[0]
for a,b in zip(xz,xz[1:]): s.append(s[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
from pyproj import Transformer; T=Transformer.from_crs(4326,3301,always_xy=True)
pe=[T.transform(p[1],p[0]) for p in pts]
out=[[0,0]]
for k in range(1,len(pts)):
    se=R.project(Point(pe[k]))
    if se-out[-1][0]>=500 or k==len(pts)-1: out.append([round(se),round(s[k])])
print(json.dumps(out)); print('etak', round(R.length), 'game', round(s[-1]))
