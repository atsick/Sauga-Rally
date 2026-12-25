import sys,json
from PIL import Image,ImageDraw
st=sys.argv[1];V=json.load(open(f'air/{st}.json'));n=0
for a in range(0,len(V),4):
    B=V[a:a+4];W=Image.new('RGB',(1524,432*len(B)),0);D=ImageDraw.Draw(W)
    for q,v in enumerate(B):
        pass
        for k,t in enumerate(('photo','game')):W.paste(Image.open(f"air/{v['n']}_{t}.jpg"),(k*762,q*432))
        x,y=0,q*432
        D.text((x+5,y+5),v['n']+' '+v['date'],fill=(255,255,0))
    W.save(f'air/sheet_{st}_{n}.jpg',quality=88);n+=1
print(n)
