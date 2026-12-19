import sys,json,math; sys.path.insert(0,'tools'); from roads import load; import router, stagemap
import os; R=load(os.environ.get('RD','data/roads'))
GRAVEL={'type':{'Põhimaantee':8,'Tugimaantee':4,'Kõrvalmaantee':1.6,'Ramp või ühendustee':8,'Tänav':2,'Rada':1.3,'Muu tee':1.0},'surf':{'Kruuskate':0.7,'Pinnas':1.1,'Püsikate':1.6}}
TOWN={'type':{'Põhimaantee':3,'Tugimaantee':2,'Ramp või ühendustee':9,'Rada':4,'Muu tee':2},'surf':{}}
AIR={'type':{'Rada':5,'Tänav':1.5,'Põhimaantee':5},'surf':{'Pinnas':5,'Kruuskate':2}}
GS={'gravel':router.build(R,GRAVEL),'town':router.build(R,TOWN),'air':router.build(R,AIR)}
S=json.load(open('stages.json'))
out={}
for k,v in S.items():
    if k.startswith('_') or v.get('area')!=os.environ.get('AREA','tartu'): continue
    G=GS[v['prof']]
    r=router.route(G,[tuple(p) for p in v['via']]); out[k]=r
    print(f"== {k}: {r['km']:.2f} km", r['surf']); print('  ', ' > '.join(f"{n}@{d}" for n,d,s in r['names']))
    stagemap.draw(R,f'plan_{k}.png',routes=[r],places={n:tuple(p) for n,p in v.get('places',{}).items()},px=1500,title=k)
json.dump({**(json.load(open('plan_routes.json')) if os.path.exists('plan_routes.json') else {}),**{k:{'pts':v['pts'],'km':v['km']} for k,v in out.items()}},open('plan_routes.json','w'))
