"""wall colours of the game's buildings from the solved slanted photos: per wall facing the camera, its middle band is projected, what the
laser model says stands in between is left out, windows (dark) are left out; many photos -> one colour"""
import os;ROOT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../..')
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from pose import *
import math,collections,datetime
ND=Ras('ndsm')
sys.path.insert(0,ROOT+'/tools/stagegeo');import roofshape as RS
def roof_edges(T):
    """creases and outer edges of LOD2 roof triangles"""
    e=collections.defaultdict(list);n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9;n*=np.sign(n[:,2:])
    for k,t in enumerate(T):
        q=[tuple(np.round(p,2)) for p in t]
        for a in range(3):
            i,j=q[a],q[(a+1)%3]
            if i!=j:e[(min(i,j),max(i,j))].append(k)
    return [(np.array(i),np.array(j)) for (i,j),k in e.items() if (len(k)==1 or n[k[0]]@n[k[1]]<.98) and np.hypot(i[0]-j[0],i[1]-j[1])>1]
def sun(y,mo,d,h,mi,off):
    n=datetime.datetime(y,mo,d,h,mi)-datetime.timedelta(hours=off);doy=n.timetuple().tm_yday+(n.hour+n.minute/60)/24;g=2*math.pi/365*(doy-1)
    dec=.006918-.399912*math.cos(g)+.070257*math.sin(g)-.006758*math.cos(2*g)+.000907*math.sin(2*g);eq=229.18*(.000075+.001868*math.cos(g)-.032077*math.sin(g)-.014615*math.cos(2*g)-.040849*math.sin(2*g))
    ha=math.radians((n.hour*60+n.minute+eq+4*26.2)/4-180);la=math.radians(58.4);sa=math.sin(la)*math.sin(dec)+math.cos(la)*math.cos(dec)*math.cos(ha);alt=math.asin(sa)
    az=math.atan2(-math.sin(ha)*math.cos(dec),(math.sin(dec)-sa*math.sin(la))/math.cos(la));return np.array([math.sin(az)*math.cos(alt),math.cos(az)*math.cos(alt),math.sin(alt)])
def shift(gray,p,Q):
    """the houses' own edges against the photo's: the small shift left over"""
    g=cv2.GaussianBlur(gray,(0,0),1).astype(np.float32);gx,gy=cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1);best=(-1,0,0);L=[]
    for a,b in Q:
        n=int(np.hypot(*(b-a)));
        if n<8:continue
        t=np.linspace(0,1,n)[:,None];d=(b-a)/n;q=a+(b-a)*t;L.append(np.c_[q,np.tile([-d[1],d[0]],(n,1))])
    if len(L)<20:return 0,0,0
    L=np.concatenate(L);h,w=gray.shape;c0=None
    for dx in range(-10,11):
        for dy in range(-10,11):
            u=np.round(L[:,0]+dx).astype(int);v=np.round(L[:,1]+dy).astype(int);k=(u>0)&(v>0)&(u<w-1)&(v<h-1);s=np.minimum(np.abs(gx[v[k],u[k]]*L[k,2]+gy[v[k],u[k]]*L[k,3]),250).mean()
            if dx==dy==0:c0=s
            if s>best[0]:best=(s,dx,dy)
    return best[1],best[2],best[0]/max(c0,1)
def main_colour(c):
    """the colour most of the wall has: the biggest group of alike pixels that is not window-dark"""
    lum=c.mean(1);k=lum>max(28,.45*np.percentile(lum,80));q=c[k] if k.sum()>6 else c;L=cv2.cvtColor((q[None]/255).astype(np.float32),cv2.COLOR_RGB2LAB)[0]*[.6,1.4,1.4]
    m=L[::max(1,len(L)//120)];n=(np.linalg.norm(L[:,None]-m[None],axis=2)<11).sum(0);b=m[np.argmax(n)];g=np.linalg.norm(L-b,axis=1)<13
    G_=q[g];ch=np.hypot(*(L[g][:,1:]/1.4).T);t=G_[ch>=np.percentile(ch,60)] if g.sum()>12 else G_;return [float(x) for x in t.mean(0)],float(g.mean())
def run(st,off=3,dbg=None):
    G=json.load(open(f'dump/{st}.json'));H=G['houses'];obs=collections.defaultdict(list);S=[]
    for f in glob.glob('pose/*.json'):
        p=json.load(open(f))
        if p and p['n']>=25 and p['rms']<4.5:S.append(p)
    R=np.array([r[1:3] for r in G['road']]);hx=np.array([[h['E'],h['N']] for h in H]);used=0
    xy=np.array([[h['E'],h['N']] for h in H]);TT=RS.load_models('lod2',(xy[:,0].min()-60,xy[:,1].min()-60,xy[:,0].max()+60,xy[:,1].max()+60));nz=np.cross(TT[:,1]-TT[:,0],TT[:,2]-TT[:,0]);TT=TT[np.abs(nz[:,2])>.12*np.linalg.norm(nz,axis=1)];tc=TT.mean(1)
    base=TT[:,:,2].min(1);RE={}
    def redges(i):
        if i not in RE:
            b=H[i];c,s=math.cos(b['ang']),math.sin(b['ang']);d=tc[:,:2]-[b['E'],b['N']];u,v=d[:,0]*c+d[:,1]*s,-d[:,0]*s+d[:,1]*c;k=np.nonzero((np.abs(u)<b['w']/2+.5)&(np.abs(v)<b['d']/2+.5))[0]
            if len(k):g=np.nanmedian(height(np.array([b['E'],b['E']+1.]),np.array([b['N'],b['N']+1.])));k=k[tc[k,2]>g+1.2]
            RE[i]=roof_edges(TT[k]) if len(k) else []
        return RE[i]
    for p in S:
        near=np.nonzero(np.hypot(*(hx-[p['E0'],p['N0']]).T)<520)[0]
        if not len(near):continue
        im=cv2.imread('foto/'+p['id']+'.jpg');h,w=im.shape[:2];p['C0']=np.array(p['C0']);C=p['C0'];E0,N0=p['E0'],p['N0'];used+=1
        rad=640;res=1.0;Z=DTM.win(E0-rad,N0-rad,E0+rad,N0+rad,res)[0];A=ND.win(E0-rad,N0-rad,E0+rad,N0+rad,res)[0];Z=np.where(np.isnan(Z),np.nanmedian(Z),Z);A=np.where(np.isnan(A),0,A)
        at=lambda M,x,y:M[(rad-y).astype(int).clip(0,2*rad-1),(x+rad).astype(int).clip(0,2*rad-1)]
        sn=sun(*map(int,p['name'].split('_')[0].split('-')[:5]),off);W=[];Q=[]
        for i in near:
            b=H[i];x,y=b['E']-E0,b['N']-N0;c,s=math.cos(b['ang']),math.sin(b['ang']);u=np.linspace(-.35,.35,5);gz=float(np.median(at(Z,x+c*u*b['w'],y+s*u*b['w'])))
            ev=(b['h']+.5 if b.get('rk') else min(b['h']+.5,(b.get('floors') or 1)*3.2+.5));rd=b.get('rh') or b['d']*.28
            for k,(lx,ly,L,nx,ny) in enumerate([(0,b['d']/2,b['w'],-s,c),(0,-b['d']/2,b['w'],s,-c),(b['w']/2,0,b['d'],c,s),(-b['w']/2,0,b['d'],-c,-s)]):
                mx,my=x+c*lx-s*ly,y+s*lx+c*ly;tx,ty=-ny,nx;P=np.array([[mx-tx*L/2,my-ty*L/2,gz+ev],[mx+tx*L/2,my+ty*L/2,gz+ev]]);vd=C-[mx,my,gz+2];vd/=np.linalg.norm(vd);fc=vd[0]*nx+vd[1]*ny
                if fc<.12:continue
                a,b2,z=proj(p,P)
                if (z<50).any():continue
                Q.append((np.array([a[0],b2[0]]),np.array([a[1],b2[1]])));W.append((i,k,mx,my,tx,ty,nx,ny,L,gz,ev,vd,fc))
        Q=[]
        for i in near:
            for e in redges(i)[:14]:
                a,b2,z=proj(p,np.array(e)-[E0,N0,0])
                if (z>50).all() and (a>5).all() and (a<w-5).all() and (b2>5).all() and (b2<h-5).all():Q.append((np.array([a[0],b2[0]]),np.array([a[1],b2[1]])))
        g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY);dx,dy,gain=shift(g,p,Q)
        if gain==0:continue
        rgb=im[:,:,::-1].astype(np.float32);gs=cv2.GaussianBlur(g,(0,0),.8).astype(np.float32);GX,GY=cv2.Sobel(gs,cv2.CV_32F,1,0),cv2.Sobel(gs,cv2.CV_32F,0,1);snap={}
        def local(i):
            """this house's own small shift: its eaves, ridge, wall feet and corners against the photo's edges"""
            E=[(e[0]-[E0,N0,0],e[1]-[E0,N0,0],1) for e in redges(i)]
            if not E:return dx,dy,0
            U,V,_=proj(p,np.array([q for e in E for q in e[:2]]));L=[]
            for q,e in enumerate(E):
                A,B=np.array([U[2*q],V[2*q]]),np.array([U[2*q+1],V[2*q+1]]);n=int(np.hypot(*(B-A)))
                if n<5:continue
                t=np.linspace(0,1,n)[:,None];d=(B-A)/n;L.append(np.c_[A+(B-A)*t,np.tile([-d[1],d[0],e[2]],(n,1))])
            if not L:return dx,dy,0
            L=np.concatenate(L);best=None;c0=[]
            for ax in range(-7,8):
                for ay in range(-7,8):
                    u=(L[:,0]+dx+ax).round().astype(int);v=(L[:,1]+dy+ay).round().astype(int);k=(u>0)&(v>0)&(u<w-1)&(v<h-1)
                    if k.mean()<.8:return dx,dy,0
                    q=(np.minimum(np.abs(GX[v[k],u[k]]*L[k,2]+GY[v[k],u[k]]*L[k,3]),220)*L[k,4]).sum()/L[k,4].sum();c0.append(q);q-=.0035*(ax*ax+ay*ay)*q
                    if best is None or q>best[0]:best=(q,ax,ay)
            return dx+best[1],dy+best[2],best[0]/np.median(c0)
        roofc={}
        def pick(X,lx,ly):
            u,v,z=proj(p,X);u=u+lx;v=v+ly;k=(u>2)&(v>2)&(u<w-3)&(v<h-3)
            if k.sum()<6:return None
            return np.median(rgb[v[k].round().astype(int),u[k].round().astype(int)],0)
        def roof(i,lx,ly):
            if i not in roofc:
                b=H[i];c,s=math.cos(b['ang']),math.sin(b['ang']);out=[]
                for sg in (-1,1):
                    a,q=np.meshgrid(np.linspace(-.35,.35,7)*b['w'],np.linspace(.1,.36,4)*sg*b['d']);x=b['E']-E0+c*a.ravel()-s*q.ravel();y=b['N']-N0+s*a.ravel()+c*q.ravel()
                    t=pick(np.c_[x,y,at(Z,x,y)+at(A,x,y)],lx,ly)
                    if t is not None:out.append([float(j) for j in t])
                roofc[i]=out
            return roofc[i]
        for (i,k,mx,my,tx,ty,nx,ny,L,gz,ev,vd,fc) in W:
            if i not in snap:snap[i]=local(i)
            lx,ly,pk=snap[i]
            hu=max(6,int(L*3));hv=8;a=np.linspace(-.42,.42,hu)*L;zz=np.linspace(.8,max(1.3,ev-.6),hv);a,zz=np.meshgrid(a,zz);X=np.c_[(mx+tx*a).ravel(),(my+ty*a).ravel(),gz+zz.ravel()]
            u,v,z=proj(p,X);u=u+lx;v=v+ly;ok=(u>4)&(v>4)&(u<w-5)&(v<h-5)
            for t in (2.2,3.5,5,7,9.5,12.5,16,21,27,35,45):
                q=X+vd*(t/math.hypot(vd[0],vd[1]));A_=at(A,q[:,0],q[:,1]);ok&=at(Z,q[:,0],q[:,1])+np.where(A_>1.2,A_,0)<q[:,2]+.4
            if ok.mean()<.35:continue
            c=np.stack([cv2.remap(rgb[:,:,j],u[ok].astype(np.float32)[None],v[ok].astype(np.float32)[None],cv2.INTER_LINEAR)[0] for j in range(3)],1)
            up=np.array([[mx-tx*L/2,my-ty*L/2,gz+.8],[mx+tx*L/2,my+ty*L/2,gz+.8],[mx,my,gz+max(1.3,ev-.6)]]);pu,pv,_=proj(p,up);area=abs((pu[1]-pu[0])*(pv[2]-pv[0])-(pv[1]-pv[0])*(pu[2]-pu[0]))*ok.mean()
            if area<30:continue
            col,sh=main_colour(c);lit=float(sn@np.array([nx,ny,0]))
            a_,q_=np.meshgrid(np.linspace(-.42,.42,9)*L,[1.2,1.8,2.4]);gx_=mx+tx*a_.ravel()+nx*q_.ravel();gy_=my+ty*a_.ravel()+ny*q_.ravel();gr=pick(np.c_[gx_,gy_,at(Z,gx_,gy_)],lx,ly)
            obs[i].append(dict(rf=roof(i,lx,ly),gr=None if gr is None else [float(j) for j in gr],k=k,c=col,sh=sh,lit=lit,area=float(min(area,1500)),pk=float(pk),ok=float(ok.mean()),p=p['id'],q=[float(u[ok].min()),float(u[ok].max()),float(v[ok].min()),float(v[ok].max())],cor=[[float(u[a]),float(v[a])] for a in (0,hu-1,-1,-hu)],dn=[int(dx),int(dy),round(float(gain),2)]))
    return G,H,obs,used
if __name__=='__main__':
    for off in (0,2,3):
        G,H,o,n=run(sys.argv[1],off);a=[(x['lit'],sum(x['c'])/3) for v in o.values() for x in v];a=np.array(a);print('offset',off,'photos',n,'houses',len(o),'walls',len(a),'corr of brightness with sun',np.corrcoef(np.clip(a[:,0],0,1),a[:,1])[0,1].round(3),'lit mean',a[a[:,0]>.3,1].mean().round(),'shade',a[a[:,0]<0,1].mean().round())
