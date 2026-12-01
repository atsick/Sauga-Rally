import numpy as np, collections
def components(P, I):
    n=len(P); par=np.arange(n)
    def f(a):
        r=a
        while par[r]!=r: r=par[r]
        while par[a]!=r: par[a],a=r,par[a]
        return r
    key={}
    for i,v in enumerate(np.round(P,4)):
        k=tuple(v)
        if k in key: par[f(i)]=f(key[k])
        else: key[k]=i
    for t in I:
        a=f(t[0]); par[f(t[1])]=a; par[f(t[2])]=f(t[0])
    lab=np.array([f(i) for i in range(n)])
    tl=lab[I[:,0]]
    return lab, tl
