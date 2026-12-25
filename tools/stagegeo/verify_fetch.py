"""python3 tools/stagegeo/verify_fetch.py <work dir> etak|ndsm|dtm|orto|cir|reg|lod2 (step 120): the open data verify.py and refine.py need, for all
stages at once (about 5 GB of downloads, kept small on disk). First: node tools/stagegeo/worlddump.mjs <work dir>/dump (it also writes <work dir>/stages.json).
  etak   26 topography layers within 450 m, 5000 objects a page (Chase's way: one answer is cut at 5000 without a word)
  ndsm / dtm   1 m heights above ground / 1 m ground      orto / cir   the newest leaf-off (April - early May) photo: colour 0.5 m / infrared 1 m
  reg    forest register stands (metsaregister:eraldis)    lod2   3D building models of the municipalities
Needs: pip install rasterio shapely numpy. Source: Maa- ja Ruumiamet, Keskkonnaagentuur (forest register)."""
import json,os,re,sys,subprocess,io,zipfile,urllib.parse
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import LineString,box
W=sys.argv[1].rstrip('/')+'/';S=json.load(open(W+'stages.json'))
R={k:LineString(v['EN']) for k,v in S.items()}
G='https://geoportaal.maaruum.ee/index.php?lang_id=2&plugin_act=otsing'
def get(u,t=600):
    return subprocess.run(['curl','-sSfL','--http1.1','--max-time',str(t),'--retry','4','--retry-all-errors',u],check=True,capture_output=True).stdout
LAY='''e_501_tee_j e_501_tee_a e_401_hoone_ka e_405_piire_j e_601_elektriliin_j e_202_seisuveekogu_a e_203_vooluveekogu_j e_203_vooluveekogu_a
e_302_ou_a e_303_haritav_maa_a e_304_lage_a e_305_puittaimestik_a e_305_puittaimestik_j e_305_puittaimestik_p e_306_margala_a e_301_muu_kolvik_a e_307_turbavali_a
e_101_kivi_p e_602_tehnopaigaldis_p e_206_truup_j e_502_roobastee_j e_505_liikluskorralduslik_rajatis_ka e_505_liikluskorralduslik_rajatis_j e_402_korgrajatis_p e_403_muu_rajatis_ka e_403_muu_rajatis_p'''.split()
def etak(job):
    sid,layer=job;fn=W+f'etak/{sid}.{layer}.json'
    if os.path.exists(fn):return
    b=R[sid].buffer(450);x0,y0,x1,y1=b.bounds;out={}
    q=2500
    for e in range(int(x0),int(x1)+1,q):
        for n in range(int(y0),int(y1)+1,q):
            if not b.intersects(box(e,n,e+q,n+q)):continue
            start=0
            while True:
                p=urllib.parse.urlencode({'service':'WFS','version':'2.0.0','request':'GetFeature','typeNames':'etak:'+layer,'outputFormat':'application/json','srsName':'EPSG:3301','sortBy':'etak_id','count':5000,'startIndex':start,'bbox':f'{n},{e},{n+q},{e+q},urn:ogc:def:crs:EPSG::3301'})
                f=json.loads(get('https://gsavalik.envir.ee/geoserver/etak/ows?'+p,240))['features']
                for a in f:out[a['id']]=a
                if len(f)<5000:break
                start+=5000
    json.dump(list(out.values()),open(fn,'w'));return sid,layer,len(out)
def ndsm(s):
    fn=W+f'ndsm/{s}.tif'
    if os.path.exists(fn):return
    d=get(f'{G}&kaardiruut={s}&andmetyyp=ndsm_rel_1m_geotiff&dl=1&f={s}_ndsm_1m.tif&page_id=664')
    if d[:2] in(b'II',b'MM'):open(fn,'wb').write(d)
    else:print('no ndsm',s)
def dtm(s):
    fn=W+f'dtm/{s}.tif'
    if os.path.exists(fn):return
    d=get(f'{G}&kaardiruut={s}&andmetyyp=dem_1m_geotiff&dl=1&f={s}_dtm_1m.tif&page_id=664',900)
    if d[:2] in(b'II',b'MM'):open(fn,'wb').write(d)
    else:print('no dtm',s,d[:80])
def orto(s):
    import rasterio
    from rasterio.enums import Resampling
    fn=W+f'orto/{s}.tif'
    if os.path.exists(fn):return
    l=get(f'{G}&kaardiruut={s}&andmetyyp=ortofoto_eesti_rgb&page_id=662').decode()
    nm=sorted(set(re.findall(r'f=(\d+_OF_RGB_GeoTIFF_\d+_(?:04_\d\d|05_0\d)(?:-(?:04_\d\d|05_0\d))?\.zip)',l)))
    if not nm:print('no spring photo',s);return
    z=W+f'orto/{s}.zip';subprocess.run(['curl','-sSfL','--http1.1','--max-time','1500','--retry','4','--retry-all-errors','-o',z,f'{G}&kaardiruut={s}&andmetyyp=ortofoto_eesti_rgb&dl=1&f={nm[-1]}&page_id=662'],check=True)
    zz=zipfile.ZipFile(z);m=next(a for a in zz.namelist() if a.endswith('.tif'));zz.extract(m,W+'orto/x'+s);p=W+f'orto/x{s}/{m}'
    with rasterio.open(p) as d:
        a=d.read((1,2,3),out_shape=(3,10000,10000),resampling=Resampling.average)
        t=d.transform*d.transform.scale(d.width/10000,d.height/10000)
        with rasterio.open(fn,'w',driver='GTiff',height=10000,width=10000,count=3,dtype='uint8',crs='EPSG:3301',transform=t,compress='JPEG',tiled=True,photometric='YCBCR') as o:o.write(a)
    subprocess.run(['rm','-rf',z,W+'orto/x'+s]);return s,nm[-1]
def cir(s):
    import rasterio
    from rasterio.enums import Resampling
    fn=W+f'cir/{s}.tif'
    if os.path.exists(fn):return
    l=get(f'{G}&kaardiruut={s}&andmetyyp=ortofoto_eesti_cir&page_id=662').decode()
    nm=sorted(set(re.findall(r'f=(\d+_OF_CIR_GeoTIFF_\d+_(?:04_\d\d|05_0\d)(?:-(?:04_\d\d|05_0\d))?\.zip)',l)))
    if not nm:return s,'none',sorted(set(re.findall(r'CIR_GeoTIFF_[\d_-]+',l)))
    z=W+f'cir/{s}.zip';subprocess.run(['curl','-sSfL','--http1.1','--max-time','1500','--retry','4','--retry-all-errors','-o',z,f'{G}&kaardiruut={s}&andmetyyp=ortofoto_eesti_cir&dl=1&f={nm[-1]}&page_id=662'],check=True)
    zz=zipfile.ZipFile(z);m=next(a for a in zz.namelist() if a.endswith('.tif'));zz.extract(m,W+'cir/x'+s)
    with rasterio.open(W+f'cir/x{s}/{m}') as d:
        a=d.read((1,2,3),out_shape=(3,5000,5000),resampling=Resampling.average);t=d.transform*d.transform.scale(d.width/5000,d.height/5000)
        with rasterio.open(fn,'w',driver='GTiff',height=5000,width=5000,count=3,dtype='uint8',crs='EPSG:3301',transform=t,compress='deflate',tiled=True) as o:o.write(a)
    subprocess.run(['rm','-rf',z,W+'cir/x'+s]);return s,nm[-1]
def reg(job):
    sid,lay=job;b=R[sid].buffer(450);x0,y0,x1,y1=b.bounds;out={};q=2500
    for e in range(int(x0),int(x1)+1,q):
        for n in range(int(y0),int(y1)+1,q):
            if not b.intersects(box(e,n,e+q,n+q)):continue
            f=json.loads(get(f'https://gsavalik.envir.ee/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName={lay}&outputFormat=application/json&srsName=EPSG:3301&bbox={e},{n},{e+q},{n+q}',240))['features']
            if len(f)>=5000:print('cap',sid)
            for a in f:out[a['id']]=a
    json.dump(list(out.values()),open(W+f"forest/{sid}.json",'w'));return sid,len(out)
what=sys.argv[2]
os.makedirs(W+{'reg':'forest'}.get(what,what),exist_ok=True)
if what=='etak':
    with ThreadPoolExecutor(6) as ex:
        c={}
        for r in ex.map(etak,[(k,l) for k in R for l in LAY]):
            if r:c.setdefault(r[0],0);c[r[0]]+=r[2]
        print(c)
if what=='ndsm':
    a=set()
    for r in R.values():
        b=r.buffer(330);x0,y0,x1,y1=b.bounds
        for e in range(int(x0)//1000,int(x1)//1000+1):
            for n in range(int(y0)//1000,int(y1)//1000+1):
                if b.intersects(box(e*1000,n*1000,e*1000+1000,n*1000+1000)):a.add('%03d%03d'%(n%1000,e))
    print(len(a),'sheets')
    with ThreadPoolExecutor(4) as ex:list(ex.map(ndsm,sorted(a)))
s5=lambda pad:sorted({(int(e//5000*5),int(n//5000*5)) for r in R.values() for x0,y0,x1,y1 in [r.bounds] for e in range(int(x0-pad)//5000*5000,int(x1+pad)+1,5000) for n in range(int(y0-pad)//5000*5000,int(y1+pad)+1,5000) if r.buffer(pad).intersects(box(e,n,e+5000,n+5000))})
nm=lambda e,n:f"{n//100-59}{e//100-2}{n//10%10}{e//10%10}{(3 if n%10 else 1)+(1 if e%10 else 0)}"
if what=='dtm':
    a=[nm(e,n) for e,n in s5(500)];print(len(a),a)
    with ThreadPoolExecutor(3) as ex:list(ex.map(dtm,a))
if what=='orto':
    a=[nm(e,n) for e,n in s5(320)];print(len(a),a)
    for s in a:print(orto(s),flush=True)
if what=='reg':
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(reg,[(k,'metsaregister:eraldis') for k in R]):print(r,flush=True)
if what=='cir':
    for e,n in s5(320):print(cir(nm(e,n)),flush=True)
if what=='lod2':
    for m in ('Põhja-Sakala vald','Viljandi vald','Tartu vald','Tartu linn','Nõo vald','Elva vald','Kambja vald','Luunja vald'):
        zipfile.ZipFile(io.BytesIO(get(f"{G}&andmetyyp=hooned_lod2&dl=1&f=hooned_lod2-{urllib.parse.quote(m.replace(' ','_'))}-obj.zip&page_id=837"))).extractall(W+'lod2')
print('done',what)
