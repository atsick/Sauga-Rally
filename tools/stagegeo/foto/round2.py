"""second round of photos: road stretches no solved photo shows, and houses near the road still without a colour"""
import json,math,glob,numpy as np,collections,os
from vote import *
import pickle
F=json.load(open('foto.json'));tried={os.path.basename(f)[:-5] for f in glob.glob('pose/*.json')};S=[p for p in (json.load(open(f)) for f in glob.glob('pose/*.json')) if p and p['n']>=25 and p['rms']<4.5];out={};n0=0
for s,L0 in F.items():
    G=json.load(open(f'dump/{s}.json'));R=np.array([r[:3] for r in G['road']]);P=[]
    for p in L0:
        y,m,d=map(int,p['date'].split('-'))
        if y<2016 or not((m==3 and d>=10) or m==4 or (m==5 and d<=12)) or str(p['id']) in tried:continue
        P.append({**p,'st':s,'y':y})
    if not P:print(s,'none');continue
    xy=np.array([[p['E'],p['N']] for p in P]);a=0;b=0
    cov=np.array([sum(np.hypot(p['E0']-r[1],p['N0']-r[2])<330 for p in S) for r in R]);last=-1e9
    for k,r in enumerate(R):
        if cov[k]==0 and r[0]-last>380:
            d=np.hypot(*(xy-r[1:3]).T);c=[i for i in np.argsort(d)[:14] if d[i]<300 and str(P[i]['id']) not in out][:3]
            for i in c:out[str(P[i]['id'])]=P[i];a+=1
            last=r[0]
    if s!='tartu6':
        H=[(h['E'],h['N']) for h in G['houses'] if np.hypot(*(R[:,1:]-[h['E'],h['N']]).T).min()<75];hn=np.array([sum(np.hypot(p['E0']-h[0],p['N0']-h[1])<260 for p in S) for h in H])
        need={i:4-int(hn[i]) for i in range(len(H)) if hn[i]<4}
        for o in out.values():
            for i in list(need):
                if o['st']==s and math.hypot(o['E']-H[i][0],o['N']-H[i][1])<240:need[i]-=.5
        for _ in range(45):
            g=[sum(need[i]>0 for i in need if math.hypot(q[0]-H[i][0],q[1]-H[i][1])<240) if str(P[k]['id']) not in out else 0 for k,q in enumerate(xy)];k=int(np.argmax(g))
            if not g[k]:break
            out[str(P[k]['id'])]=P[k];b+=1
            for i in need:
                if math.hypot(xy[k][0]-H[i][0],xy[k][1]-H[i][1])<240:need[i]-=.5
    print(s,'spring photos left',len(P),'road',a,'houses',b)
json.dump(list(out.values()),open('sel2.json','w'));print(len(out))
