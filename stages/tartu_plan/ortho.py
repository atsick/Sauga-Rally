import sys,os,urllib.request
def get(E0,N0,E1,N1,px=1600,out='o.jpg'):
    h=int(px*(N1-N0)/(E1-E0))
    u=f"https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox={E0},{N0},{E1},{N1}&width={px}&height={h}&format=image/jpeg"
    open(out,'wb').write(urllib.request.urlopen(u,timeout=120).read()); return out
if __name__=='__main__':
    a=list(map(float,sys.argv[1:5])); get(*a,px=int(sys.argv[5]),out=sys.argv[6])
