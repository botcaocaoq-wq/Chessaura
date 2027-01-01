# Vẽ vân gỗ cho bàn cờ vây (thớ dọc rõ nét)
from PIL import Image
import random, math
random.seed(7); N=1024
def noise(n):
    k=[random.random() for _ in range(n+2)]
    def f(x):
        x%=n; i=int(x); t=x-i; t=t*t*(3-2*t); return k[i]*(1-t)+k[i+1]*t
    return f
wob,broad,mid,fine,pore=noise(9),noise(23),noise(90),noise(340),noise(1000)
px=[]
for y in range(N):
    for x in range(N):
        u=x+9*wob(y/260)+2*math.sin(y/140+x/300)
        g=(broad(u/46)-.5)*.9+(mid(u/11)-.5)*.65+(fine(u/3)-.5)*.35
        line=max(0,math.sin(u/17+5*broad(u/90)))**14
        s=g*.42-line*.26+(random.random()-.5)*.07
        if pore(x+y*37)>.86: s-=.12
        base=(206,146,78)
        px.append(tuple(max(0,min(255,int(c*(1+s*m)))) for c,m in zip(base,(0.75,0.95,1.15))))
im=Image.new('RGB',(N,N)); im.putdata(px); im.save('docs/wood.png',optimize=True)
