import sys,json,glob,math,numpy as np,cv2
from pose import DTM,proj
def zoom(E,N,out,r=30,n=6,h=5,size=480):
    S=[p for p in (json.load(open(f)) for f in glob.glob('pose/*.json')) if p and p['n']>=25 and math.hypot(p['E0']-E,p['N0']-N)<420];z=float(np.nanmedian(DTM.win(E-2,N-2,E+2,N+2,1.)[0]))+h;T=[]
    for p in sorted(S,key=lambda p:p['date'],reverse=True):
        p['C0']=np.array(p['C0']);u,w,d=proj(p,np.array([[E-p['E0'],N-p['N0'],z]]));u,w=int(u[0]),int(w[0]);k=int(r*p['f']/d[0])
        if u<k or w<k or u>p['w']-k or w>p['h']-k:continue
        c=cv2.resize(cv2.imread(f"foto/{p['id']}.jpg")[w-k:w+k,u-k:u+k],(size,size),interpolation=cv2.INTER_CUBIC);cv2.putText(c,p['date'],(6,22),0,.7,(0,255,255),2);T.append(c)
        if len(T)>=n:break
    while len(T)<n:T.append(np.zeros((size,size,3),np.uint8))
    cv2.imwrite(out,np.vstack([np.hstack(T[:n//2]),np.hstack(T[n//2:])]));print(len(S))
if __name__=='__main__':zoom(float(sys.argv[1]),float(sys.argv[2]),sys.argv[3],float(sys.argv[4]) if len(sys.argv)>4 else 30)
