import json,subprocess,math,collections
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
from shapely.geometry import LineString,Point
T=Transformer.from_crs(3301,4326,always_xy=True);B=Transformer.from_crs(4326,3301,always_xy=True)
S=json.load(open('stages.json'));out={}
def q(e0,n0,e1,n1):
    a=T.transform(e0,n0);b=T.transform(e1,n1)
    u=f'https://fotoladu.maaruum.ee/paring_db_cluster.php?l=avaleht&a_lat={a[1]:.5f}&a_lng={a[0]:.5f}&u_lat={b[1]:.5f}&u_lng={b[0]:.5f}&m=17'
    t=subprocess.run(['curl','-sS','-m','90','--retry','3',u],capture_output=True,text=True).stdout
    return json.loads(t)['features'] if t.strip().startswith('{') else []
for s,v in S.items():
    L=LineString(v['EN']);b=L.buffer(700);x0,y0,x1,y1=b.bounds;c=[]
    from shapely.geometry import box
    for e in range(int(x0),int(x1)+1,1000):
        for n in range(int(y0),int(y1)+1,1000):
            if b.intersects(box(e,n,e+1000,n+1000)):c.append((e,n,e+1000,n+1000))
    with ThreadPoolExecutor(4) as ex:R=list(ex.map(lambda k:q(*k),c))
    d={}
    for f in sum(R,[]):
        p=f['properties'];lo,la=f['geometry']['coordinates'];E,N=B.transform(lo,la);r=L.distance(Point(E,N))
        if r<700:d[p['id']]={**p,'E':round(E),'N':round(N),'s':round(L.project(Point(E,N))),'r':round(r)}
    out[s]=list(d.values());print(s,len(c),'cells max per cell',max(map(len,R)),'photos',len(d),sorted(collections.Counter(x['date'][:4] for x in d.values()).items())[-9:],'segments 500m with photo',len({x['s']//500 for x in d.values() if x['date']>'2012' and x['r']<500}),'of',int(L.length//500)+1,flush=True)
json.dump(out,open('foto.json','w'))
