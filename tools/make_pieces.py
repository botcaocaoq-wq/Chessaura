# Vẽ bộ quân cờ phẳng kiểu 2D: thân đặc, viền đậm (chạy ở thư mục gốc dự án)
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import os
W,H,S=600,820,2
def P(p): return [(x*S,y*S) for x,y in p]
def E(d,x0,y0,x1,y1,f=255): d.ellipse([x0*S,y0*S,x1*S,y1*S],fill=f)
def R(d,x0,y0,x1,y1,r=24,f=255): d.rounded_rectangle([x0*S,y0*S,x1*S,y1*S],r*S,fill=f)
def G(d,p,f=255): d.polygon(P(p),fill=f)
def base(d): R(d,105,720,495,800,34); R(d,140,660,460,735,30)
def pawn(d):
    base(d); G(d,[(170,670),(215,600),(250,470),(350,470),(385,600),(430,670)]); R(d,190,430,410,495,30); E(d,205,240,395,440)
def rook(d):
    base(d); G(d,[(185,670),(205,390),(395,390),(415,670)]); R(d,145,300,455,405,18)
    for x in(145,262,380): R(d,x,215,x+75,320,12)
def bishop(d):
    base(d); G(d,[(180,670),(240,540),(360,540),(420,670)]); R(d,185,500,415,565,28); E(d,175,215,425,525); G(d,[(205,300),(300,165),(395,300)]); E(d,263,110,337,184)
def queen(d):
    base(d); G(d,[(170,670),(215,450),(385,450),(430,670)]); R(d,165,420,435,480,28)
    G(d,[(195,440),(95,220),(210,330),(195,160),(270,310),(300,130),(330,310),(405,160),(390,330),(505,220),(405,440)])
    for x,y in((95,215),(195,150),(300,120),(405,150),(505,215)): E(d,x-34,y-34,x+34,y+34)
def king(d):
    base(d); G(d,[(175,670),(220,480),(380,480),(425,670)]); R(d,170,450,430,510,28)
    G(d,[(205,465),(120,335),(150,265),(235,250),(300,290),(365,250),(450,265),(480,335),(395,465)])
    R(d,272,70,328,300,10); R(d,215,115,385,170,10)
def knight(d):
    base(d); G(d,[(160,675),(185,560),(285,455),(275,415),(160,470),(100,455),(80,395),(200,265),(245,215),(250,120),(320,180),(400,210),(470,295),(495,420),(470,560),(440,675)])
# nét trang trí bên trong: (đường kẻ), (chấm mắt)
LINES={'p':[[(195,700),(405,700)]],'r':[[(160,390),(440,390)],[(195,662),(405,662)]],
 'b':[[(300,260),(300,390)],[(245,320),(355,320)],[(200,500),(400,500)]],
 'q':[[(185,435),(415,435)],[(190,662),(410,662)]],'k':[[(185,463),(415,463)],[(190,662),(410,662)]],
 'n':[[(330,205),(405,300),(425,430),(400,560)],[(110,425),(165,405)]]}
def render(k,fn,white):
    m=Image.new('L',(W*S,H*S)); fn(ImageDraw.Draw(m))
    fill,line=((255,255,255),(84,80,78)) if white else ((92,82,76),(45,39,36))
    shade=(218,214,210) if white else (74,65,60)
    im=Image.new('RGB',m.size,fill)
    half=Image.new('L',m.size); ImageDraw.Draw(half).rectangle([345*S,0,W*S,H*S],fill=255)
    im.paste(shade,mask=half)
    inner=m.filter(ImageFilter.MinFilter(19*S+1))
    im.paste(line,mask=ImageChops.subtract(m,inner))
    d=ImageDraw.Draw(im); ink=line if white else (205,198,192)
    for l in LINES[k]: d.line(P(l),fill=ink,width=14*S,joint='curve')
    if k=='n': d.ellipse([255*S,285*S,295*S,325*S],fill=ink)
    im.putalpha(m); return im.resize((W//2,H//2),Image.LANCZOS)
os.makedirs('docs/pieces',exist_ok=True)
sheet=Image.new('RGB',(1800,820),(150,110,80))
for row,c in enumerate('wb'):
    for i,(k,fn) in enumerate(zip('kqbnrp',(king,queen,bishop,knight,rook,pawn))):
        im=render(k,fn,c=='w'); im.save(f'docs/pieces/{c}{k}.png'); sheet.paste(im,(i*300,row*410),im)
sheet.save('/tmp/sheet.png')
