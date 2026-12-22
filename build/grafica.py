"""Luna piena in proiezione ortografica da una mappa della superficie, piu' icona e copertine Steam."""
import numpy as np, cv2, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
m=cv2.imread('moon_map.jpg'); H,W=m.shape[:2]
def moon(D):
    N=D*2; r=N/2
    y,x=np.mgrid[0:N,0:N].astype(np.float32); X=(x-r+.5)/r; Y=(r-y-.5)/r
    R2=X*X+Y*Y; Z=np.sqrt(np.clip(1-R2,0,1))
    lon=np.arctan2(X,Z); lat=np.arcsin(np.clip(Y,-1,1))
    c=cv2.remap(m,(lon/(2*np.pi)+.5)*W-.5,(.5-lat/np.pi)*H-.5,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    g=c.mean(2); vis=g[R2<.9]; lo,hi=np.percentile(vis,[.5,99.7]); g=np.clip((g-lo)/(hi-lo),0,1)
    g=cv2.GaussianBlur(g.astype(np.float32),(0,0),N/700); g=.27+.78*g**.95
    b=cv2.GaussianBlur(g,(0,0),N/260); g=g+.05*(g-b)               # nitidezza dei crateri
    g*= .72+.28*Z**.45                                               # lieve calo al bordo, come al plenilunio
    rgb=np.stack([g*1.0,g*.975,g*.925],2); a=(R2<=.995).astype(np.float32)
    o=(np.clip(np.dstack([rgb,a]),0,1)*255).astype(np.uint8)
    o[...,:3][R2>.995]=o[...,:3][(R2<.99)].mean(0)*.8
    return Image.fromarray(cv2.resize(o,(D,D),interpolation=cv2.INTER_AREA),'RGBA')
def sky(w,h,seed=3):
    rng=np.random.default_rng(seed); g=np.linspace(0,1,h)[:,None,None]
    im=np.broadcast_to(np.array([9,12,24])*(1-g)+np.array([20,26,46])*g,(h,w,3)).copy()
    im+=rng.normal(0,.8,(h,w,1))
    for _ in range(w*h//5200):
        im[rng.integers(h),rng.integers(w)]+=rng.uniform(25,170)
    return Image.fromarray(np.clip(im,0,255).astype(np.uint8)).convert('RGBA')
def put(bg,D,cx,cy):
    gl=Image.new('L',(bg.width//4,bg.height//4),0); r=D/8*1.04
    ImageDraw.Draw(gl).ellipse((cx/4-r,cy/4-r,cx/4+r,cy/4+r),fill=120)
    gl=gl.filter(ImageFilter.GaussianBlur(D/30)).resize(bg.size,Image.BICUBIC)
    bg.paste(Image.new('RGBA',bg.size,(196,206,235,255)),(0,0),gl); mo=moon(D); bg.alpha_composite(mo,(max(0,int(cx-D/2)),max(0,int(cy-D/2))),(max(0,-int(cx-D/2)),max(0,-int(cy-D/2)))) ; return bg
def text(im,s,size,x,y,anchor='mm',bold=True,col='#f6f3ea'):
    f=ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-%s.ttf'%('Bold' if bold else 'Regular'),size)
    ImageDraw.Draw(im).text((x,y),s,font=f,fill=col,anchor=anchor)
if __name__=='__main__':
    os.makedirs('../grafica-steam',exist_ok=True); S='../grafica-steam/'
    moon(640).save('../src/luna.png')
    ic=put(sky(1024,1024),800,512,512); k=Image.new('L',(1024,1024),0); ImageDraw.Draw(k).rounded_rectangle((0,0,1023,1023),200,fill=255); ic.putalpha(k)
    ic.resize((512,512),Image.LANCZOS).save('icon.png')
    c=put(sky(600,900),480,300,350); text(c,'Full-Luna!',88,300,720); text(c,'Client non ufficiale per Amazon Luna',24,300,795,bold=False,col='#c9cede'); c.convert('RGB').save(S+'copertina-verticale.png')
    c=put(sky(920,430),330,215,215); text(c,'Full-Luna!',84,425,195,'lm'); text(c,'Client non ufficiale per Amazon Luna',23,429,268,'lm',False,'#c9cede'); c.convert('RGB').save(S+'copertina-orizzontale.png')
    put(sky(1920,620),520,1440,310).convert('RGB').save(S+'sfondo.png')
    l=Image.new('RGBA',(900,240),(0,0,0,0)); text(l,'Full-Luna!',160,450,120); l.save(S+'logo.png')
