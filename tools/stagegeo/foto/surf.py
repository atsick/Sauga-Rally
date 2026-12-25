import os;ROOT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../..')
import sys,json,numpy as np,cv2,re;sys.path.insert(0,ROOT+'/tools/stagegeo');sys.argv=['v','.']
import verify as V
from shapely.geometry import shape,Point,LineString
O=V.Rasters('orto')
lab=lambda c:cv2.cvtColor((c[None]/255).astype(np.float32),cv2.COLOR_RGB2LAB)[0]
for s in json.load(open('stages.json')):
    G=json.load(open(f'dump/{s}.json'));R=np.array([r[:3] for r in G['road']]);L=LineString(R[:,1:]);d=json.load(open(f'etak/{s}.e_501_tee_j.json'));T=[(shape(f['geometry']),f['properties']) for f in (d['features'] if isinstance(d,dict) else d)]
    ref={}
    for k in('Püsikate','Kruuskate'):
        P=np.array([[*g.interpolate(v).coords[0][:2]] for g,p in T if p.get('teekate_tekst')==k and g.distance(L)<500 for v in np.arange(5,g.length,20)]);c=O.at(P[:,0],P[:,1])[:3].T;c=c[np.isfinite(c).all(1)&(c.sum(1)>30)];ref[k]=np.percentile(lab(c)[:,2],[20,50,80]) if len(c)>20 else None
    if ref['Kruuskate'] is None:print(s,'no gravel ref');continue
    lim=(ref['Püsikate'][1]+ref['Kruuskate'][1])/2
    seg=[]
    X=R[::2];t=np.gradient(X[:,1:],axis=0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9;B=[]
    for o in(-1.6,-.8,0,.8,1.6):
        c=O.at(X[:,1]-t[:,1]*o,X[:,2]+t[:,0]*o)[:3].T;ok=np.isfinite(c).all(1);v=np.full(len(X),np.nan);l=lab(np.nan_to_num(c));v[ok&(l[:,0]>35)]=l[ok&(l[:,0]>35),2];B.append(v)
    b=np.nanmedian(np.array(B),0);w=13;m=np.array([np.nanmedian(b[max(0,i-w):i+w+1]) for i in range(len(b))]);look=np.where(m<lim,'A','G')
    et=[min(T,key=lambda q:q[0].distance(Point(x[1],x[2])))[1].get('teekate_tekst') for x in X[::4]];et=np.repeat(et,4)[:len(X)]
    out=[];
    for i in range(len(X)):
        e='A' if et[i]=='Püsikate' else 'G'
        if e!=look[i]:
            if out and X[i,0]-out[-1][1]<60 and out[-1][2]==e:out[-1][1]=X[i,0]
            else:out.append([X[i,0],X[i,0],e])
    print(s,'asphalt',ref['Püsikate'].round(1),'gravel',ref['Kruuskate'].round(1),'| map and photo disagree:',[(int(a),int(b),'map asphalt, looks gravel' if e=='A' else 'map gravel, looks asphalt') for a,b,e in out if b-a>250])
