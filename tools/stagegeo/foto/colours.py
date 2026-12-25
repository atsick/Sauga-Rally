"""all walls of a stage -> one colour a building, checked against the colours from Ats's street-level videos"""
import os;ROOT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../..')
import sys;st=sys.argv[1]
from walls import *;from vote import *;import pickle
if len(sys.argv)<3:
    G,H,obs,n=run(st,3);pickle.dump((G,H,dict(obs),n),open(f'obs_{st}.pkl','wb'))
else:G,H,obs,n=pickle.load(open(f'obs_{st}.pkl','rb'))
t=open(ROOT+f'/src/geo/{st}.js').read();k=t.index('export const');GG=json.loads(t[t.index('{',k):t.rindex('}')+1]);q,c=GG['q'],GG.get('c') or [585000,6484000]
def EN(x,z):
    a,b=x/1000,z/1000;T=[1,a,b,a*a,a*b,b*b];return sum(q[2][i]*T[i] for i in range(6)),sum(q[3][i]*T[i] for i in range(6))
out={};GE=np.array([EN(h[0],h[1]) for h in GG['houses']]);val=[]
for i,v in obs.items():
    v=[x for x in v if x['pk']>1.12]
    if not v:continue
    f,a,L,np_=final(v);d=np.hypot(*(GE-[H[i]['E'],H[i]['N']]).T);j=int(np.argmin(d))
    if d[j]>max(1.5,.3*max(H[i]['w'],H[i]['d'])):continue
    if a<.5 or np_<2 or L<(12 if np_>3 else 20) or f.mean()<48:continue
    A_=lab(f)[0];sun_=sum(x['area']**.5 for x in v if x['lit']>.3)/sum(x['area']**.5 for x in v)
    if (A_[0]<47 and (A_[2]<2 or sun_<.35)) or (A_[0]<62 and A_[2]<-6 and A_[1]>2):continue
    out['%.1f,%.1f'%tuple(GG['houses'][j][:2])]=dict(c=[float(x) for x in f],a=a,n=np_,L=L)
    p=GG['houses'][j][8]
    if p>=0 and not (GG['houses'][j][9]=='start'):val.append((j,p,f,a,np_,L))
json.dump(out,open(f'col_{st}.json','w'));print(st,'photos',n,'buildings seen',len(obs),'coloured',len(out),'of',len(H))
if val:
    e=[];hue=[]
    for j,p,f,a,np_,L in val:
        g=np.array([p>>16,p>>8&255,p&255]);A,B=lab(g)[0],lab(f)[0];e.append(np.linalg.norm(A-B));hue.append(np.linalg.norm(A[1:]-B[1:]))
        if len(val)<130 and len(e)<26:print('  video #%06x photo #%02x%02x%02x'%(p,*[int(x) for x in f]),'d %.0f hue %.0f'%(e[-1],hue[-1]),'agree %.2f n %d'%(a,np_))
    print('against the videos:',len(val),'median difference %.0f, colour only %.0f; within 25: %.0f%%'%(np.median(e),np.median(hue),100*np.mean(np.array(e)<25)))
