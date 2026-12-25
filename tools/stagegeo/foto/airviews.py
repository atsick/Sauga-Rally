"""places along a stage: crop of a solved slanted photo + game camera from the same side: python3 airviews.py <stage> <step m>"""
import json,glob,numpy as np,cv2,sys,math
st,step=sys.argv[1],float(sys.argv[2]);ids=list(json.load(open('stages.json')))
G=json.load(open(f'dump/{st}.json'));R=np.array([r[:3] for r in G['road']]);HS=np.array([[h['E'],h['N']] for h in G['houses']]) if G['houses'] else np.zeros((0,2));S=[p for p in (json.load(open(f)) for f in glob.glob('pose/*.json')) if p and p['n']>=25 and p['rms']<4.5]
import rasterio
from pose import Ras
D=Ras('dtm')
def proj(p,X):
    Y=(np.asarray(X,float)-p['C0'])@np.array(p['R']).T;return p['f']*Y[0]/Y[2]+p['w']/2,p['f']*Y[1]/Y[2]+p['h']/2,Y[2]
V=[];s=step/3;used=[]
while s<R[-1,0]:
    # the point of this piece with most houses round it that a photo shows
    best=None
    for k in np.nonzero((R[:,0]>=s-step/3)&(R[:,0]<s+step/3))[0][::4]:
        E,N=R[k,1:];hn=(np.hypot(*(HS-[E,N]).T)<90).sum()
        for p in S:
            d=math.hypot(p['E0']-E,p['N0']-N)
            if d<330:
                q=min(hn,12)-d/60
                if best is None or q>best[0]:best=(q,k,p)
    if best:
        _,k,p=best;E,N=R[k,1:];z=float(np.nanmedian(D.win(E-2,N-2,E+2,N+2,1.)[0]));u,v,_=proj(p,[E-p['E0'],N-p['N0'],z]);C=np.array(p['C0'])-[E-p['E0'],N-p['N0'],z];dist=np.linalg.norm(C);sc=p['f']/dist
        dg=300.;hh=2*dg*math.tan(math.radians(31))*sc;ww=hh*760/430;a,b=int(u-ww/2),int(v-hh/2);im=cv2.imread(f"foto/{p['id']}.jpg");im=cv2.copyMakeBorder(im,500,500,500,500,cv2.BORDER_CONSTANT)
        c=im[b+500:int(b+500+hh),a+500:int(a+500+ww)]
        if c.size:
            n=f'{st}_{int(R[k,0])}';cv2.imwrite(f'air/{n}_photo.jpg',cv2.resize(c,(760,430),interpolation=cv2.INTER_CUBIC));V.append(dict(st=ids.index(st),n=n,EN=[E,N],off=(C/dist*dg).tolist(),date=p['date']))
    s+=step
json.dump(V,open(f'air/{st}.json','w'));print(st,len(V),'of',int(R[-1,0]/step))
