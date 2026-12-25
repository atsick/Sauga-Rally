import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import cv2;cv2.setNumThreads(1)
from pose import *
k=int(sys.argv[1]);L=sorted(json.load(open(sys.argv[2] if len(sys.argv)>2 else 'sel.json')),key=lambda p:(p['st'],p['E']//800,p['N']//800))[k::2];os.makedirs('pose',exist_ok=True)
n=g=0
for p in L:
    o=f"pose/{p['id']}.json"
    if os.path.exists(o):continue
    fn='foto/'+p['id']+'.jpg'
    if not os.path.exists(fn):subprocess.run(['curl','-sSf','-m','90','--retry','3','-o',fn,f"https://fotoladu.maaruum.ee/data/{p['dir']}/hd/{p['file']}"])
    try:r=pose(fn,p['E'],p['N'])
    except Exception as e:r=None;print('ERR',p['id'],repr(e)[:120],flush=True)
    if r:r.update(id=p['id'],date=p['date'],name=p['file'],st=p['st'])
    json.dump(r,open(o,'w'));n+=1;g+=bool(r)
    if n%20==0:print(k,n,'/',len(L),'solved',g,flush=True)
print('done',k,n,g)
