"""Route along ETAK roads through via points. route(vias, prof) -> dict(pts, km, surf, names)"""
import sys, json, math, networkx as nx
sys.path.insert(0,'tools'); from roads import load
from scipy.spatial import cKDTree
import numpy as np
SKIP=('kergliiklus','jalg','trepp')
def build(R, prof):
    G=nx.Graph()
    for f in R:
        p=f['properties']; t=(p['tyyp_tekst'] or '').lower()
        if any(w in t for w in SKIP): continue
        g=f['geometry']; L=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
        k=prof.get('type',{}).get(p['tyyp_tekst'],1.0)*prof.get('surf',{}).get(p['teekate_tekst'],1.0)
        k*=prof.get('name',{}).get(p['nimetus'],1.0)
        for l in L:
            for a,b in zip(l,l[1:]):
                A=(round(a[0],1),round(a[1],1)); B=(round(b[0],1),round(b[1],1))
                if A==B: continue
                d=math.dist(A,B); G.add_edge(A,B,w=d*k,d=d,surf=p['teekate_tekst'],name=p['nimetus'] or ('('+p['tyyp_tekst']+')'),typ=p['tyyp_tekst'])
    big=max(nx.connected_components(G),key=len); G=G.subgraph(big).copy()
    return G
def route(G, vias):
    nodes=list(G.nodes); T=cKDTree(np.array(nodes))
    q=[T.query(v) for v in vias]; snap=[nodes[i] for d,i in q]
    bad=[(k,round(d)) for k,(d,i) in enumerate(q) if d>30]
    if bad: print('  far vias:',bad)
    path=[snap[0]]
    used=[]
    for a,b in zip(snap,snap[1:]):
        p=nx.shortest_path(G,a,b,weight='w'); path+=p[1:]
        for u,v in zip(p,p[1:]): G[u][v]['w']*=4; used.append((u,v))
    for u,v in used: G[u][v]['w']/=4
    km=0; surf={}; names=[]
    for a,b in zip(path,path[1:]):
        e=G[a][b]; km+=e['d']; surf[e['surf']]=surf.get(e['surf'],0)+e['d']
        if not names or names[-1][0]!=e['name']: names.append([e['name'],round(km-e['d']),e['surf']])
    return dict(pts=path,km=km/1000,surf={k:round(v) for k,v in surf.items()},names=names)
