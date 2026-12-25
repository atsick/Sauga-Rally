import cv2,numpy as np,json,sys,time,rasterio,glob,os,subprocess
W=os.getcwd()+'/'
class Ras:
    def __init__(s,d):
        s.f=[(r.bounds,p) for p in sorted(glob.glob(W+d+'/*.tif')) for r in [rasterio.open(p)]];s.h={}
    def win(s,x0,y0,x1,y1,res,bands=1):
        """north-up array of the box at res m"""
        from rasterio.windows import from_bounds
        from rasterio.enums import Resampling
        w,h=int(round((x1-x0)/res)),int(round((y1-y0)/res));out=np.full((bands,h,w),np.nan,np.float32) if bands==1 else np.zeros((bands,h,w),np.uint8)
        for b,p in s.f:
            a0,a1,b0,b1=max(x0,b.left),min(x1,b.right),max(y0,b.bottom),min(y1,b.top)
            if a1-a0<res or b1-b0<res:continue
            if p not in s.h:s.h[p]=rasterio.open(p)
            r=s.h[p];ww,hh=int(round((a1-a0)/res)),int(round((b1-b0)/res))
            a=r.read(list(range(1,bands+1)),window=from_bounds(a0,b0,a1,b1,r.transform),out_shape=(bands,hh,ww),resampling=Resampling.average if bands==3 else Resampling.nearest)
            i,j=int(round((y1-b1)/res)),int(round((a0-x0)/res));hh=min(hh,h-i);ww=min(ww,w-j);out[:,i:i+hh,j:j+ww]=a[:,:hh,:ww]
        if bands==1:out[(out<-500)|(out>1e5)]=np.nan
        return out
ORT,DTM=Ras('orto'),Ras('dtm')
sift=cv2.SIFT_create(4500,contrastThreshold=0.02)
clahe=cv2.createCLAHE(3,(8,8))
def feats_photo(g):
    """ASIFT-like: undo the tilt: stretch the photo vertically (t) for several tilts; no rotation needed: the camera is held level"""
    K,D=[],[];h,w=g.shape
    for t in (1.0,1.5,2.1,2.9):
        im=cv2.resize(g,(w,int(h*t)),interpolation=cv2.INTER_CUBIC);
        if t>1:im=cv2.GaussianBlur(im,(0,0),0.8*np.sqrt(t*t-1),sigmaY=0.01) if False else im
        im=cv2.resize(im,None,fx=1/np.sqrt(t),fy=1/np.sqrt(t),interpolation=cv2.INTER_AREA)
        k,d=sift.detectAndCompute(im,None)
        if d is None:continue
        sx,sy=w/im.shape[1],h/im.shape[0];K.append(np.array([(q.pt[0]*sx,q.pt[1]*sy) for q in k],np.float32));D.append(d)
    return np.concatenate(K),np.concatenate(D)
root=lambda d:np.sqrt(d/(d.sum(1,keepdims=True)+1e-7)).astype(np.float32)
_o={}
def feats_orto(x0,y0,S=500,res=0.8):
    key=(x0,y0)
    if key not in _o:
        a=ORT.win(x0-20,y0-20,x0+S+20,y0+S+20,res,3)
        if a.max()==0:_o[key]=None
        else:
            g=clahe.apply(cv2.cvtColor(a.transpose(1,2,0),cv2.COLOR_RGB2GRAY));k,d=cv2.SIFT_create(3500,contrastThreshold=0.02).detectAndCompute(g,None)
            _o[key]=(np.array([(x0-20+(q.pt[0]+.5)*res,y0+S+20-(q.pt[1]+.5)*res) for q in k]),root(d)) if d is not None else None
        if len(_o)>50:_o.pop(next(iter(_o)))
    return _o[key]
def height(E,N):
    a=DTM.win(E.min()-5,N.min()-5,E.max()+5,N.max()+5,2.0)[0];y1=N.max()+5;x0=E.min()-5
    return a[((y1-N)/2).astype(int).clip(0,a.shape[0]-1),((E-x0)/2).astype(int).clip(0,a.shape[1]-1)]
VERB=False
def guess(P,X,w,h):
    """the listed point is the middle of the photo: try headings, tilts, distances; the one most matches agree with"""
    best=(0,)
    zc=np.median(X[np.hypot(X[:,0],X[:,1])<400,2]) if (np.hypot(X[:,0],X[:,1])<400).any() else np.median(X[:,2]);f=2.33*w;Y=X-[0,0,zc]
    for az in np.arange(0,2*np.pi,np.pi/18):
        for pi in np.radians([22,28,34,41,49,58,70]):
            fw=np.array([np.sin(az)*np.cos(pi),np.cos(az)*np.cos(pi),-np.sin(pi)]);rt=np.array([np.cos(az),-np.sin(az),0]);dn=np.cross(fw,rt);R=np.stack([rt,dn,fw]);V=Y@R.T
            for d in 700*1.2**np.arange(0,8):
                z=V[:,2]+d;ok=z>50;u=f*V[:,0]/z+w/2-P[:,0];v=f*V[:,1]/z+h/2-P[:,1];e=np.hypot(u,v);q=np.maximum(0,1-e/(170*w/1920))[ok].sum()
                if q>best[0]:best=(q,az,pi,d,np.nonzero(ok&(e<190*w/1920))[0])
    return best
def proj(p,X):
    c=(X-p['C0'])@np.array(p['R']).T;z=c[:,2];return p['f']*c[:,0]/z+p['w']/2,p['f']*c[:,1]/z+p['h']/2,z
def refine(gray,p,E0,N0,rad,res,search,verb):
    """photo laid over the map with pose p, features matched near their own place, pose solved again"""
    w,h=p['w'],p['h'];n=int(2*rad/res);gx=E0-rad+(np.arange(n)+.5)*res;gy=N0+rad-(np.arange(n)+.5)*res
    Z=DTM.win(E0-rad,N0-rad,E0+rad,N0+rad,res)[0];Z=np.where(np.isnan(Z),np.nanmedian(Z),Z).astype(np.float64)
    XX,YY=np.meshgrid(gx,gy);X=np.c_[XX.ravel()-E0,YY.ravel()-N0,Z.ravel()];u,v,z=proj(p,X);u[z<20]=-1e4
    # ground size of a photo pixel: only where it is not much coarser than res
    W1=cv2.remap(gray,u.reshape(n,n).astype(np.float32),v.reshape(n,n).astype(np.float32),cv2.INTER_AREA if 0 else cv2.INTER_LINEAR);ok=((u>5)&(u<w-5)&(v>5)&(v<h-5)).reshape(n,n)
    if ok.mean()<.03:return None
    key=(E0,N0,rad,res)
    a=ORT.win(E0-rad,N0-rad,E0+rad,N0+rad,res,3).transpose(1,2,0);G=clahe.apply(cv2.cvtColor(a,cv2.COLOR_RGB2GRAY));m=cv2.erode(ok.astype(np.uint8)*255,np.ones((9,9)))
    S1=cv2.SIFT_create(5000,contrastThreshold=0.015);k1,d1=S1.detectAndCompute(clahe.apply(W1),m);k2,d2=S1.detectAndCompute(G,m)
    if d1 is None or d2 is None or len(k1)<30 or len(k2)<30:return None
    a1,a2=np.array([k.pt for k in k1]),np.array([k.pt for k in k2]);d1,d2=root(d1),root(d2);an1,an2=np.array([k.angle for k in k1]),np.array([k.angle for k in k2]);s1,s2=np.array([k.size for k in k1]),np.array([k.size for k in k2])
    from scipy.spatial import cKDTree
    T=cKDTree(a2);I=T.query_ball_point(a1,search/res);P,Q=[],[]
    for q,c in enumerate(I):
        if len(c)<2:continue
        c=np.array(c);da=np.abs((an2[c]-an1[q]+180)%360-180);c=c[(da<35)&(np.abs(np.log(s2[c]/s1[q]))<.6)]
        if len(c)<1:continue
        dd=np.linalg.norm(d2[c]-d1[q],axis=1);b=np.argmin(dd);far=dd[np.hypot(*(a2[c]-a2[c[b]]).T)>4]
        if dd[b]<.62 and (len(far)==0 or dd[b]<.86*far.min()):P.append(a1[q]);Q.append(a2[c[b]])
    if len(P)<15:return None
    P,Q=np.array(P),np.array(Q);H,mk=cv2.findHomography(P,Q,cv2.USAC_MAGSAC,max(3,search/12)/res*1.0,maxIters=30000,confidence=.9999)
    if H is None:return None
    k=mk[:,0]>0
    if verb:print('  refine search',search,'pairs',len(P),'agree',k.sum())
    if k.sum()<14:return None
    P,Q=P[k],Q[k];ij=np.round(P-.0).astype(int).clip(0,n-1);mp=lambda a:cv2.remap(a.reshape(n,n).astype(np.float32),P[:,0].astype(np.float32)[None],P[:,1].astype(np.float32)[None],cv2.INTER_LINEAR).ravel();uv=np.c_[mp(u),mp(v)].astype(np.float64)
    qi=np.round(Q).astype(int).clip(0,n-1);X=np.c_[E0-rad+(Q[:,0]+.5)*res-E0,N0+rad-(Q[:,1]+.5)*res-N0,Z[qi[:,1],qi[:,0]]]
    return fit(uv,X,p,search)
def fit(uv,X,p,search):
    from scipy.optimize import least_squares
    w,h=p['w'],p['h'];r0=cv2.Rodrigues(np.array(p['R']))[0][:,0];x0=np.r_[r0,p['C0'],np.log(p['f']/w)]
    def res(x):
        R=cv2.Rodrigues(x[:3])[0];c=(X-x[3:6])@R.T;f=np.exp(x[6])*w;z=np.maximum(c[:,2],1);return np.r_[f*c[:,0]/z+w/2-uv[:,0],f*c[:,1]/z+h/2-uv[:,1],(x[6]-np.log(2.33))*20]
    o=least_squares(res,x0,loss='soft_l1',f_scale=3*w/1920,x_scale=np.r_[.01,.01,.01,5,5,5,.02],max_nfev=200);e=res(o.x)[:-1].reshape(2,-1);e=np.hypot(*e);k=e<8*w/1920
    if k.sum()<12:return None
    X,uv=X[k],uv[k];o=least_squares(res,o.x,loss='soft_l1',f_scale=2*w/1920,x_scale=np.r_[.01,.01,.01,5,5,5,.02],max_nfev=200);e=np.hypot(*res(o.x)[:-1].reshape(2,-1))
    return dict(R=cv2.Rodrigues(o.x[:3])[0].tolist(),C0=o.x[3:6].tolist(),f=float(np.exp(o.x[6])*w),w=w,h=h,n=int((e<4*w/1920).sum()),rms=float(np.median(e)),spread=[float(np.ptp(uv[:,0])/w),float(np.ptp(uv[:,1])/h)])
def pose(path,E0,N0,rad=650,verb=False):
    im=cv2.imread(path);h,w=im.shape[:2];s=0.6;g=clahe.apply(cv2.cvtColor(cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY))
    kp,dp=feats_photo(g);kp=kp/s;dp=root(dp);A,B=[],[]
    for x in range(int((E0-rad)//500*500),int(E0+rad),500):
        for y in range(int((N0-rad)//500*500),int(N0+rad),500):
            f=feats_orto(x,y)
            if f:A.append(f[0]);B.append(f[1])
    if not A:return None
    A=np.concatenate(A);B=np.concatenate(B)
    fl=cv2.FlannBasedMatcher(dict(algorithm=1,trees=4),dict(checks=32));m=fl.knnMatch(dp,B,k=6);P,Q=[],[]
    for c in m:
        a=c[0];o=next((q for q in c[1:] if np.hypot(*(A[q.trainIdx]-A[a.trainIdx]))>4),None)
        if o is None or a.distance<0.82*o.distance:P.append(kp[a.queryIdx]);Q.append(A[a.trainIdx])
    if len(P)<14:return None
    P,Q=np.array(P,np.float64),np.array(Q);z=height(Q[:,0],Q[:,1]);ok=~np.isnan(z);P,Q,z=P[ok],Q[ok],z[ok]
    X=np.c_[Q[:,0]-E0,Q[:,1]-N0,z].astype(np.float64);g=guess(P,X,w,h)
    if verb:print('guess %.1f az %.0f pitch %.0f dist %.0f, %d'%(g[0],np.degrees(g[1]),np.degrees(g[2]),g[3],len(g[4])) if len(g)>1 else 'none')
    if len(g)<2 or g[0]<9:return None
    _,az,pi,d,_=g;fw=np.array([np.sin(az)*np.cos(pi),np.cos(az)*np.cos(pi),-np.sin(pi)]);rt=np.array([np.cos(az),-np.sin(az),0]);R=np.stack([rt,np.cross(fw,rt),fw])
    zc=float(np.nanmedian(height(np.array([E0,E0+1.]),np.array([N0,N0+1.]))));p=dict(R=R.tolist(),C0=(np.array([0,0,zc])-fw*d).tolist(),f=2.33*w,w=w,h=h)
    full=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
    for rad,res,se in ((450,1.0,110),(500,1.0,40),(620,.8,12)):
        q=refine(full,p,E0,N0,rad,res,se,verb)
        if q is None:return None
        p=q
    p['E0'],p['N0']=float(E0),float(N0);p['file']=os.path.basename(path)
    if verb:print({k:p[k] for k in('n','f','C0','rms','spread')})
    return p
if __name__=='__main__':
    VERB=True
    for fn,E,N in [('2022-04-21-09-59-19_K2.jpg',585388,6488888),('2023-06-07-09-46-05_K1.jpg',585243,6489096),('2024-04-28-13-00-33_K1.jpg',585274,6489041)]:
        t=time.time();pose('foto/'+fn,E,N,verb=True);print(fn,round(time.time()-t,1),'s')
