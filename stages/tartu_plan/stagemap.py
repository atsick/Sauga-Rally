import sys, json, math; sys.path.insert(0,'tools')
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from PIL import Image; import ortho
def draw(R, out, bbox=None, routes=(), places={}, names=True, px=1600, ortho_on=True, title=''):
    if bbox is None:
        xs=[p[0] for r in routes for p in r['pts']]; ys=[p[1] for r in routes for p in r['pts']]
        pad=350; bbox=[min(xs)-pad,min(ys)-pad,max(xs)+pad,max(ys)+pad]
    E0,N0,E1,N1=bbox; w=E1-E0; h=N1-N0
    fig,ax=plt.subplots(figsize=(12,12*h/w),dpi=px/12)
    if ortho_on:
        f=ortho.get(E0,N0,E1,N1,px=min(2400,px),out='/tmp/_o.jpg'); im=Image.open(f); ax.imshow(im,extent=(E0,E1,N0,N1),alpha=.75)
    col={'Kruuskate':'#d9a35a','Püsikate':'#dddddd','Pinnas':'#9acd32','Kivikate':'#ff66ff'}
    lab={}
    for f in R:
        p=f['properties']; t=(p['tyyp_tekst'] or '').lower()
        if any(k in t for k in ('kergliiklus','jalg','trepp')): continue
        g=f['geometry']; L=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
        for l in L:
            if not any(E0<c[0]<E1 and N0<c[1]<N1 for c in l): continue
            xs,ys=zip(*[(c[0],c[1]) for c in l]); ax.plot(xs,ys,color=col.get(p['teekate_tekst'],'#aaa'),lw=.8)
            n=p['nimetus']
            if names and n and n not in lab and len(l)>1:
                m=l[len(l)//2]; 
                if E0<m[0]<E1 and N0<m[1]<N1: lab[n]=1; ax.text(m[0],m[1],n,fontsize=5,color='yellow',ha='center')
    for i,r in enumerate(routes):
        xs,ys=zip(*r['pts']); ax.plot(xs,ys,color=['red','cyan','magenta','orange','lime','blue'][i%6],lw=2.5,alpha=.9)
        d=0; nxt=1000
        for a,b in zip(r['pts'],r['pts'][1:]):
            d+=math.dist(a,b)
            if d>=nxt: ax.text(b[0],b[1],f"{nxt//1000}",fontsize=8,color='white',weight='bold',bbox=dict(fc='red',ec='none',pad=1)); nxt+=1000
        ax.plot(*r['pts'][0],'g^',ms=12); ax.plot(*r['pts'][-1],'ks',ms=10)
    for n,(x,y) in places.items(): ax.plot(x,y,'o',color='yellow',mec='k',ms=9); ax.text(x+40,y+40,n,color='yellow',fontsize=9,weight='bold',bbox=dict(fc='k',alpha=.5,ec='none'))
    ax.set_xlim(E0,E1); ax.set_ylim(N0,N1)
    import numpy as np
    st=250 if max(w,h)<4000 else 500
    xt=np.arange(math.ceil(E0/st)*st,E1,st); yt=np.arange(math.ceil(N0/st)*st,N1,st)
    ax.set_xticks(xt); ax.set_yticks(yt); ax.set_xticklabels([f"{int(x)%100000}" for x in xt],fontsize=6,rotation=90); ax.set_yticklabels([f"{int(y)%100000}" for y in yt],fontsize=6)
    ax.grid(color='white',alpha=.35,lw=.5); ax.set_title(title)
    plt.tight_layout(); plt.savefig(out); plt.close()
