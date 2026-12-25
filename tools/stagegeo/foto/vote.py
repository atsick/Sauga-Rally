import numpy as np,cv2
lab=lambda c:cv2.cvtColor((np.atleast_2d(np.asarray(c,float))[None]/255).astype(np.float32),cv2.COLOR_RGB2LAB)[0]
def final(v):
    """many photos -> one wall colour: walls that look like their own roof or the ground in front hardly count, sunlit ones count most"""
    c=np.array([x['c'] for x in v]);lit=np.array([x['lit'] for x in v]);w=np.array([x['area']**.5*x['sh']*max(.2,min(x['pk'],2)-1)*(3 if x['lit']>.3 else 1.2 if x['lit']>.08 else .3) for x in v]);A=lab(c)
    for q,x in enumerate(v):
        for t,m in [(r,.12) for r in x['rf']]+([(x['gr'],.12)] if x['gr'] else []):
            if np.linalg.norm((A[q]-lab(t)[0])*[.6,1.3,1.3])<9:w[q]*=m
        if c[q].min()>247:w[q]*=.3
    c=np.where(lit[:,None]>.08,c,np.minimum(c*np.array([1.5,1.36,1.17]),245));L=lab(c)*[.5,1.5,1.5]
    s=(np.exp(-(np.linalg.norm(L[:,None]-L[None],axis=2)/14)**2)*w[:,None]).sum(0);b=np.argmax(s);k=np.linalg.norm(L-L[b],axis=1)<18
    return (c[k]*w[k,None]).sum(0)/w[k].sum(),float(w[k].sum()/w.sum()),float(w[k].sum()),len({x['p'] for x,y in zip(v,k) if y})
