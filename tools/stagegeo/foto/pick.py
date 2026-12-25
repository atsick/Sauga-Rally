import json,math,collections,datetime
from shapely.geometry import LineString,Point
F=json.load(open('foto.json'));sel={};tot=0
for s,L0 in F.items():
    G=json.load(open(f'dump/{s}.json'));R=LineString([(r[1],r[2]) for r in G['road']]);H=[(h['E'],h['N']) for h in G['houses'] if R.distance(Point(h['E'],h['N']))<(110 if s!='tartu6' else 70)]
    P=[]
    for p in L0:
        y,m,d=map(int,p['date'].split('-'))
        if y<2018 or not((m==3 and d>=10) or m==4 or (m==5 and d<=8)):continue
        P.append({**p,'st':s,'y':y})
    need=[3]*len(H);use=[];cnt=collections.Counter()
    near=[[i for i,h in enumerate(H) if math.hypot(h[0]-p['E'],h[1]-p['N'])<230] for p in P]
    left=set(range(len(P)))
    while left:
        b=max(left,key=lambda k:sum(min(need[i],1) for i in near[k])*(1+.04*(P[k]['y']-2018))-(3 if any(abs(P[k]['E']-u['E'])+abs(P[k]['N']-u['N'])<60 for u in use) else 0));left.discard(b)
        g=sum(need[i]>0 for i in near[b])
        if g<max(1,0):break
        if g<1:break
        use.append(P[b]);
        for i in near[b]:need[i]-=1 if need[i]>0 else 0
        if all(n<=0 for n in need):break
    print(s,'houses',len(H),'spring photos',len(P),'chosen',len(use),'uncovered',sum(n==3 for n in need),'years',dict(collections.Counter(u['y'] for u in use)));sel[s]=use;tot+=len(use)
u={}
for s in sel:
    for p in sel[s]:u[p['id']]=p
json.dump(list(u.values()),open('sel.json','w'));print(tot,len(u))
