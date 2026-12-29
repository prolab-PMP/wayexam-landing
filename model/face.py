# 얼굴 그림: 4칸 표정(뜸, 감음, 웃음, 말함) x 4가지 눈매
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
C=512; SS=3; N=C*SS
def bez(p,n=40):
    p=np.array(p,float); t=np.linspace(0,1,n)[:,None]; return ((1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3])
def cell(style,ex):
    im=Image.new('RGBA',(N,N),(120,60,50,0)); d=ImageDraw.Draw(im); X=lambda x:N/2+x*N; Y=lambda y:N*.5+y*N
    iris=[(64,42,34),(38,92,84),(52,46,60),(70,52,40)][style]; iris2=[(158,98,52),(92,196,164),(120,120,160),(140,104,70)][style]; lash=[(46,28,26),(52,30,34),(40,34,38),(70,60,58)][style]
    w=[.098,.106,.078,.074][style]; h=[.120,.136,.076,.068][style]; ex_=[.202,.204,.196,.196][style]; ey=.050; lw=[.024,.028,.018,.017][style]
    def curve(pts,wd,col,taper=True):
        n=len(pts)
        for i in range(n):
            u=i/(n-1); r=wd*N*(.35+.65*np.sin(np.pi*min(1,max(0,u*.86+.1))) if taper else 1)/2; x,y=pts[i]; d.ellipse([X(x)-r,Y(y)-r,X(x)+r,Y(y)+r],fill=col+(255,))
    for s in (-1,1):
        cx=s*ex_
        P=lambda x,y:(cx+s*x,ey+y)
        if ex in(0,3):
            up=bez([P(-w,.022),P(-w*.6,-h*.86),P(w*.55,-h*.92),P(w*1.06,-.004)]); lo=bez([P(w*1.02,.0),P(w*.7,h*.62),P(-w*.5,h*.66),P(-w,.022)]); poly=[(X(a),Y(b)) for a,b in np.vstack([up,lo])]
            msk=Image.new('L',(N,N),0); ImageDraw.Draw(msk).polygon(poly,fill=255); ey_=Image.new('RGBA',(N,N),(255,252,248,255)); e=ImageDraw.Draw(ey_)
            iw,ih=w*.70,h*.80; ic=(cx-s*.004,ey-.004)
            box=lambda c,a,b:[X(c[0]-a),Y(c[1]-b),X(c[0]+a),Y(c[1]+b)]
            e.ellipse(box(ic,iw,ih),fill=tuple(int(v*.55) for v in iris)+(255,)); e.ellipse(box((ic[0],ic[1]+ih*.05),iw*.86,ih*.88),fill=iris+(255,))
            for k in range(14): u=k/13; e.chord(box((ic[0],ic[1]+ih*.05),iw*.84*(1-.0*u),ih*.86),20-18*(1-u)+10,160+18*(1-u)-10,fill=tuple(int(iris[q]+(iris2[q]-iris[q])*u) for q in range(3))+(255,)) if k in(4,9,13) else None
            e.ellipse(box((ic[0],ic[1]-ih*.02),iw*.38,ih*.40),fill=tuple(int(v*.35) for v in iris)+(255,))
            e.rectangle([X(cx-.2),Y(ey-h),X(cx+.2),Y(ey-h*.40)],fill=None); sh=Image.new('RGBA',(N,N),(0,0,0,0)); ImageDraw.Draw(sh).polygon([(X(a),Y(b)) for a,b in np.vstack([up+[0,-.03],(up+[0,.018])[::-1]])],fill=(70,50,80,110)); ey_.alpha_composite(sh); e=ImageDraw.Draw(ey_)
            e.ellipse(box((ic[0]-.018,ic[1]-ih*.42),iw*.30,ih*.24),fill=(255,255,255,255)); e.ellipse(box((ic[0]+.022,ic[1]+ih*.42),iw*.15,ih*.12),fill=(255,255,255,235)); im.paste(ey_,(0,0),msk)
            curve(up,lw,lash); curve(bez([P(w*.95,-.012),P(w*1.10,-.016),P(w*1.2,-.024),P(w*1.30,-.036)],14),lw*.62,lash); curve(bez([P(w*.86,h*.30),P(w*.55,h*.56),P(w*.1,h*.60),P(-w*.3,h*.54)],24),.0055,tuple(int(v*1.7) for v in lash)); curve(bez([P(-w*.8,-h*.62),P(-w*.3,-h*1.10),P(w*.4,-h*1.12),P(w*.95,-h*.62)],24),.0045,(176,112,96))
        elif ex==1: curve(bez([P(-w,.02),P(-w*.4,.052),P(w*.5,.052),P(w*1.1,.012)]),lw*.95,lash)
        else: curve(bez([P(-w*.95,.036),P(-w*.45,-h*.52),P(w*.5,-h*.55),P(w*1.02,.028)]),lw*1.05,lash)
        by=ey-h*1.02-.052-(.012 if ex==2 else 0); curve(bez([(cx-s*w*.95,by+.018),(cx-s*w*.3,by-.012),(cx+s*w*.5,by-.016),(cx+s*w*1.18,by+.014)],30),[.017,.0125,.017,.013][style],[(74,46,38),(110,66,52),(60,50,48),(150,142,138)][style])
        bl=Image.new('RGBA',(N,N),(238,110,96,0)); ImageDraw.Draw(bl).ellipse([X(cx+s*.045-.062),Y(ey+.140-.028),X(cx+s*.045+.062),Y(ey+.140+.028)],fill=(238,110,96,[84,104,40,60][style])); im.alpha_composite(bl.filter(ImageFilter.GaussianBlur(N*.012)))
    my=.246
    if ex in(0,1): curve(bez([(-.042,my-.004),(-.018,my+.012),(.018,my+.012),(.042,my-.004)],26),.0085,(150,66,58))
    else:
        o=.050 if ex==2 else .036; dp=.066 if ex==2 else .044; up=bez([(-o,my-.012),(-o*.4,my+.002),(o*.4,my+.002),(o,my-.012)]); lo=bez([(o,my-.012),(o*.8,my+dp),(-o*.8,my+dp),(-o,my-.012)]); d=ImageDraw.Draw(im); d.polygon([(X(a),Y(b)) for a,b in np.vstack([up,lo])],fill=(150,48,52,255)); d.ellipse([X(-o*.5),Y(my+dp*.32),X(o*.5),Y(my+dp*.9)],fill=(238,122,118,255)); curve(up,.008,(120,44,44)); curve(lo,.006,(120,44,44))
    if style==3:
        for s in(-1,1): curve(bez([(s*.118,.10),(s*.135,.15),(s*.128,.18),(s*.112,.20)],20),.005,(206,140,118))
    return im.resize((C,C),Image.LANCZOS)
A=Image.new('RGBA',(C*4,C*4))
for st in range(4):
    for ex in range(4): A.paste(cell(st,ex),(ex*C,st*C))
a=np.array(A); 
# 투명한 곳 색 번짐 방지
from scipy.ndimage import distance_transform_edt
ix=distance_transform_edt(a[...,3]<8,return_distances=False,return_indices=True); b=a[ix[0],ix[1]]; b[...,3]=a[...,3]; Image.fromarray(b).save('/home/claude/game/a/p/face2.png',optimize=True)
