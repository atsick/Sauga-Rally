import os;ROOT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../..')
import json,math,glob,numpy as np,os
F=json.load(open('foto.json'));tried={os.path.basename(f)[:-5] for f in glob.glob('pose/*.json')};out={}
for s,L0 in F.items():
    G=json.load(open(f'dump/{s}.json'));H=G['houses'];R=np.array([r[1:3] for r in G['road']]);g=json.load(open(f'col_{s}.json'))
    t=open(ROOT+f'/src/geo/{s}.js').read();k=t.index('export const');GG=json.loads(t[t.index('{',k):t.rindex('}')+1]);q=GG['q']
    def EN(x,z):
        a,b=x/1000,z/1000;T=[1,a,b,a*a,a*b,b*b];return sum(q[2][i]*T[i] for i in range(6)),sum(q[3][i]*T[i] for i in range(6))
    U=np.array([EN(h[0],h[1]) for h in GG['houses'] if h[8]<0 and h[6]!='ruin' and h[3]*h[4]>35]);U=U[[np.hypot(*(R-u).T).min()<60 for u in U]]
    P=[]
    for p in L0:
        y,m,d=map(int,p['date'].split('-'))
        if y<2015 or not((m==3 and d>=10) or m==4 or (m==5 and d<=12) or m>=10) or str(p['id']) in tried or str(p['id']) in out:continue
        P.append({**p,'st':s})
    if not P or not len(U):print(s,len(U),'none');continue
    xy=np.array([[p['E'],p['N']] for p in P]);D=np.hypot(xy[:,None,0]-U[None,:,0],xy[:,None,1]-U[None,:,1])<230;need=np.full(len(U),4.);n=0
    for _ in range(90 if s!='tartu6' else 120):
        g_=(D*np.minimum(need,1)[None]).sum(1);k=int(np.argmax(g_))
        if g_[k]<1:break
        out[str(P[k]['id'])]=P[k];need=np.maximum(need-D[k]*.5,0);D[k]=False;n+=1
    print(s,'houses without',len(U),'photos',n)
json.dump(list(out.values()),open('sel3.json','w'));print(len(out))
