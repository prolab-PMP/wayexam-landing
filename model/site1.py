# 현장 1호: 3층 골조 현장을 미니어처로 빚고, 걷는 데 쓰는 바닥·계단·벽 자료(site.json)를 함께 낸다
import numpy as np, json, sys
sys.path.insert(0,'/home/claude/model'); from prop import *
import prop, body
def _rb(c,h,r,R=None):                                  # 둥근 모서리 상자를 바로 그린다 (면 108개)
    c=np.asarray(c,float); h=np.asarray(h,float); r=min(r,h.min()*.9); V=[];N=[];Fc=[]
    for ax in range(3):
        u,w=[(1,2),(2,0),(0,1)][ax]
        for sg in (-1,1):
            k=len(V); g=[[-h[a],-h[a]+r,h[a]-r,h[a]] for a in range(3)]
            for i in range(4):
                for j in range(4):
                    p=np.zeros(3); p[ax]=sg*h[ax]; p[u]=g[u][i]; p[w]=g[w][j]; q=np.clip(p,-(h-r),h-r); d=p-q; d/=np.linalg.norm(d)+1e-12; V.append(q+r*d); N.append(d)
            for i in range(3):
                for j in range(3):
                    a,b,cc,dd=k+i*4+j,k+(i+1)*4+j,k+(i+1)*4+j+1,k+i*4+j+1; Fc+= [[a,b,cc],[a,cc,dd]] if sg>0 else [[a,cc,b],[a,dd,cc]]
    V=np.array(V); N=np.array(N)
    if R is not None: V=V@np.asarray(R).T; N=N@np.asarray(R).T
    return V+c,N,np.array(Fc)
def _box(s,c,h,r,col,g=0.,res=None,tris=None,R=None,xf=None):
    h=np.asarray(h,float)
    if h.min()<.0065: return s.plate(c,h,col,g,R,xf)
    v,n,f=_rb(c,h,r,R); s.raw(v,n,f,col,g,xf)
Prop.box=_box
def _surf(fn,lo,hi,res,tris):                           # 목표 면 수가 될 때까지 거듭 줄인다
    D,o=body.grid(fn,lo,hi,res); v,f,_,_=body.marching_cubes(D,0,spacing=(res,)*3); f=f[:,::-1]
    for _ in range(6):
        if len(f)<=tris*1.2: break
        v,f=body.fs.simplify(v.astype(np.float32),f.astype(np.int64),min(.9,1-tris/len(f)),agg=5)
    v=v+o; e=res*.6; n=np.stack([fn(v+np.eye(3)[k]*e)-fn(v-np.eye(3)[k]*e) for k in range(3)],1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    g=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    if (np.einsum('ij,ij->i',g,n[f[:,0]])>0).mean()<.5: f=f[:,::-1]
    return v,n,f
prop.surf=_surf
CONC=0xd3cec4; CONC2=0xbdb7ac; BLUE=0x2f6fb5; GRN=0x1f8a4c; PLY=0xd9b77a; SOIL=0x9b7a55
X=[-4.5,-1.5,1.5,4.5]; Z=[-3.,0.,3.]; H=2.8; T=.2; F=[.16,.16+H,.16+2*H]; SX,SZ=4.85,3.35; RX,RZ=4.72,3.22
HA=[-3.5,-2.75,.9,-1.55]; HB=[-.9,1.55,3.5,2.75]         # 계단 구멍 (2층 바닥, 3층 바닥)
def railline(P,a,b,y,gap=1.5):        # 안전난간: 상부난간대(노랑)·중간난간대·발끝막이판
    a=np.array(a,float); b=np.array(b,float); L=np.linalg.norm(b-a); n=max(1,int(round(L/gap)))
    for i in range(n+1): p=a+(b-a)*i/n; P.tube([p[0],y,p[1]],[p[0],y+1.04,p[1]],.024,STEEL,.75,n=8)
    P.tube([a[0],y+1.0,a[1]],[b[0],y+1.0,b[1]],.026,YEL,.45,n=8); P.tube([a[0],y+.52,a[1]],[b[0],y+.52,b[1]],.02,STEEL,.75,n=8)
    c=(a+b)/2; h=np.abs(b-a)/2; P.box([c[0],y+.07,c[1]],[max(h[0],.014),.06,max(h[1],.014)],.01,0xe9b010,.2,res=.012,tris=60)
def bldg_():
    P=Prop(); P.box([0,.08,0],[SX+.25,.08,SZ+.25],.04,CONC2,.1,res=.04,tris=900)
    for yt,hl in ((F[1],HA),(F[2],HB)):
        o=.06; y=yt-T/2
        for x0,z0,x1,z1 in ((-SX,-SZ,hl[0],SZ),(hl[2],-SZ,SX,SZ),(hl[0]-o,-SZ,hl[2]+o,hl[1]),(hl[0]-o,hl[3],hl[2]+o,SZ)): P.box([(x0+x1)/2,y,(z0+z1)/2],[(x1-x0)/2,T/2,(z1-z0)/2],.03,CONC,.1)
    for f in (0,1):
        for x in X:
            for z in Z: P.box([x,F[f]+(H-T)/2,z],[.18,(H-T)/2,.18],.03,CONC,.1,res=.025,tris=240)
    for x in X:                                          # 3층: 올리다 만 기둥과 철근, 주황 보호캡
        for z in Z:
            P.box([x,F[2]+.42,z],[.18,.42,.18],.03,CONC,.1,res=.025,tris=160)
            for a,b in ((-.1,-.1),(.1,-.1),(-.1,.1),(.1,.1)): P.tube([x+a,F[2]+.8,z+b],[x+a,F[2]+1.42,z+b],.015,0x9a5a3a,.3,n=6); P.tube([x+a,F[2]+1.40,z+b],[x+a,F[2]+1.47,z+b],.03,ORG,.4,n=8)
    for f in (1,2):                                      # 바닥 끝 난간
        y=F[f]; railline(P,[-RX,-RZ],[RX,-RZ],y); railline(P,[-RX,RZ],[RX,RZ],y); railline(P,[-RX,-RZ],[-RX,RZ],y); railline(P,[RX,-RZ],[RX,RZ],y)
    y=F[1]; railline(P,[HA[0]-.06,HA[3]+.06],[HA[2]+.06,HA[3]+.06],y); railline(P,[HA[0]-.06,HA[1]-.06],[HA[2]+.06,HA[1]-.06],y); railline(P,[HA[0]-.06,HA[1]-.06],[HA[0]-.06,HA[3]+.06],y,gap=1.3)
    y=F[2]; railline(P,[HB[0]-.06,HB[1]-.06],[HB[2]+.06,HB[1]-.06],y); railline(P,[HB[0]-.06,HB[3]+.06],[HB[2]+.06,HB[3]+.06],y); railline(P,[HB[2]+.06,HB[1]-.06],[HB[2]+.06,HB[3]+.06],y,gap=1.3)
    for i in range(7):                                   # 1층 뒤쪽: 쌓다 만 벽돌벽
        n=10-i
        for k in range(n): P.box([1.86+k*.27+(i%2)*.135,F[0]+.075+i*.15,-3.],[.125,.068,.09],.016,0xb5533c if (i*3+k)%4 else 0xc66a4e,.1,res=.014,tris=60)
    for x in (2.4,3.6):                                  # 2층: 동바리(파이프 서포트)
        for z in (-2.1,-.9):
            P.tube([x,F[1],z],[x,F[2]-T,z],.032,0xd8442e,.5,n=10); P.tube([x,F[1]+1.25,z],[x,F[2]-T-.02,z],.024,STEEL,.8,n=10)
            P.box([x,F[1]+.012,z],[.09,.012,.09],.006,0x55595e,.6,res=.008,tris=60); P.box([x,F[2]-T-.012,z],[.09,.012,.09],.006,0x55595e,.6,res=.008,tris=60); P.tube([x-.07,F[1]+1.22,z],[x+.07,F[1]+1.22,z],.012,0x55595e,.7,n=6)
    P.box([-3.,F[1]+.02,1.4],[.5,.02,.5],.012,0xf2b705,.3,res=.012,tris=120)        # 개구부 덮개
    for k in (-1,0,1): P.plate([-3.+k*.3,F[1]+.042,1.4],[.06,.002,.5],0x1d2125,.3,R=rot('y',.6))
    P.save('kit/bldg.glb')
def stair_():
    P=Prop()
    for i in range(14): P.box([i*.3+.15,(i+1)*.2-.19,0],[.15,.19,.55],.02,CONC,.1,res=.02,tris=110)
    for sz in (-.6,.6):
        for x in (0.1,1.45,2.8,4.1): y=x*2.8/4.2; P.tube([x,y,sz],[x,y+1.04,sz],.024,STEEL,.75,n=8)
        P.tube([0.1,1.0+.1*2.8/4.2,sz],[4.1,1.0+4.1*2.8/4.2,sz],.026,YEL,.45,n=8); P.tube([0.1,.52+.1*2.8/4.2,sz],[4.1,.52+4.1*2.8/4.2,sz],.02,STEEL,.75,n=8)
    P.save('kit/stair.glb')
def fence_():                                           # 가설울타리 한 칸(2m): 골판 + 파란 띠 + 지주
    P=Prop()
    for i in range(10): P.box([-.9+i*.2,.98,0],[.092,.9,.02],.016,0xf3f3ee,.35,res=.012,tris=70)
    P.box([0,1.74,.004],[.99,.11,.026],.012,BLUE,.35,res=.012,tris=90); P.box([0,.13,.004],[.99,.05,.026],.012,BLUE,.35,res=.012,tris=60)
    for x in (-1.,1.): P.tube([x,0,-.05],[x,2.0,-.05],.035,STEEL,.7,n=8); P.box([x,.05,-.05],[.12,.05,.12],.02,CONC2,.1,res=.02,tris=60)
    P.save('kit/fence.glb')
def gate_():                                            # 출입구: 기둥 + 간판 틀 (글씨는 화면에서 얹는다)
    P=Prop()
    for x in (-2.15,2.15): P.box([x,1.75,0],[.11,1.75,.11],.025,0xf2b705,.3,res=.02,tris=200); P.box([x,.07,0],[.22,.07,.22],.03,CONC2,.1,res=.02,tris=80)
    P.box([0,3.2,0],[2.3,.42,.06],.03,GRN,.3,res=.02,tris=300); P.box([0,3.2,0],[2.36,.48,.03],.02,0xf4f3ee,.3,res=.02,tris=200); P.save('kit/gate.glb')
def office_():                                          # 현장 사무실 컨테이너 6.0×2.4×2.6
    P=Prop(); W,D,Hh=3.0,1.2,2.6
    P.box([0,Hh/2+.12,0],[W,Hh/2,D],.05,0xeef0ec,.3,res=.03,tris=1500)
    for i in range(19): P.box([-W+.3+i*.3,Hh/2+.12,-D-.004],[.05,Hh/2-.18,.02],.015,0xe2e5e0,.3,res=.012,tris=40)
    for i in range(19):
        x=-W+.3+i*.3
        if abs(x+1.8)<.55 or abs(x-.9)<.85: continue
        P.box([x,Hh/2+.12,D+.004],[.05,Hh/2-.18,.02],.015,0xe2e5e0,.3,res=.012,tris=40)
    P.box([0,Hh+.14,0],[W+.04,.05,D+.04],.03,0xcfd4d0,.3,res=.03,tris=300); P.box([0,.22,D+.012],[W-.02,.1,.012],.008,BLUE,.35,res=.01,tris=80); P.box([0,.22,-D-.012],[W-.02,.1,.012],.008,BLUE,.35,res=.01,tris=80)
    P.box([-1.8,1.17,D+.02],[.45,1.0,.03],.02,BLUE,.4,res=.014,tris=200); P.box([-1.8,1.55,D+.045],[.26,.3,.012],.01,0x1d2a36,.9,res=.01,tris=60); P.tube([-1.5,1.12,D+.05],[-1.5,1.12,D+.11],.03,0xd5dadd,.9,n=10)
    P.box([.9,1.55,D+.02],[.75,.5,.03],.02,0xf7f7f4,.4,res=.014,tris=200); P.box([.9,1.55,D+.04],[.68,.43,.012],.01,0x24323f,.92,res=.01,tris=60); P.plate([.9,1.55,D+.056],[.012,.43,.004],0xf7f7f4,.4)
    P.box([2.3,2.1,D+.2],[.4,.28,.17],.04,0xe9ebe7,.4,res=.016,tris=300); P.tube([2.3,2.1,D+.36],[2.3,2.1,D+.375],.2,0x4a4f55,.5,n=18)
    for k in range(2): P.box([-1.8,.06+k*.11,D+.3+(1-k)*.22],[.55,.055,.2],.015,0x8a8f94,.5,res=.014,tris=90)
    P.box([-.6,2.2,D+.02],[.55,.2,.012],.01,GRN,.3,res=.01,tris=60); P.save('kit/office.glb')
def pallet(P,o):
    o=np.array(o,float)
    for z in (-.42,0,.42): P.box(o+[0,.05,z],[.55,.045,.05],.01,WOOD,.1,res=.012,tris=50)
    for x in (-.45,-.22,0,.22,.45): P.box(o+[x,.115,0],[.09,.012,.5],.006,WOOD,.1,res=.01,tris=40)
def bricks_():
    P=Prop(); pallet(P,[0,0,0])
    for l in range(5):
        for a in range(4):
            for b in range(4):
                if l==4 and (a+b)%3==0: continue
                P.box([-.39+a*.26,.2+l*.135,-.33+b*.22] if l%2==0 else [-.33+b*.22,.2+l*.135,-.39+a*.26],[.12,.062,.1] if l%2==0 else [.1,.062,.12],.014,0xb5533c if (a+b+l)%3 else 0xc66a4e,.1,res=.014,tris=50)
    P.save('kit/bricks.glb')
def cement_():
    P=Prop(); pallet(P,[0,0,0])
    for l in range(4):
        for a in range(2):
            for b in range(2 if l<3 else 1):
                c=[-.26+a*.52,.21+l*.155,-.2+b*.4] if l%2==0 else [-.2+b*.4,.21+l*.155,-.26+a*.52]; h=[.25,.085,.19] if l%2==0 else [.19,.085,.25]
                P.sdf(lambda p,c=np.array(c),h=np.array(h):ell(p,c,h*1.12)*.6+rbox(p,c,h,.05,None)*.4,np.array(c)-np.array(h)*1.2,np.array(c)+np.array(h)*1.2,0xcfc9b8,.05,res=.018,tris=260)
                P.box(c,[h[0]*.99,.03,h[2]*1.0],.01,0x4f7fb0,.1,res=.012,tris=60)
    P.save('kit/cement.glb')
def rebar_():
    P=Prop()
    for x in (-1.3,1.3): P.box([x,.05,0],[.06,.05,.32],.015,WOOD,.1,res=.014,tris=60)
    k=0
    for l,n in enumerate((5,4,3)):
        for i in range(n): P.tube([-2.0+.03*((k*7)%5),.125+l*.042,(i-(n-1)/2)*.046],[2.0-.03*((k*3)%4),.125+l*.042,(i-(n-1)/2)*.046],.02,0x8e5236,.35,n=7); k+=1
    for x in (-1.5,0,1.5): lathe(P,[x-.015,.165,0],[1,0,0],[(.09,0),(.135,0),(.135,.03),(.09,.03)],0x3a3d40,.6,n=14)
    P.save('kit/rebar.glb')
def pipes_():
    P=Prop()
    for x in (-1.1,1.1): P.box([x,.04,0],[.05,.04,.3],.012,WOOD,.1,res=.014,tris=50)
    for l,n in enumerate((5,4,3)):
        for i in range(n): P.tube([-1.6,.105+l*.046,(i-(n-1)/2)*.052],[1.6,.105+l*.046,(i-(n-1)/2)*.052],.0245,STEEL,.8,n=10)
    P.save('kit/pipes.glb')
def ply_():
    P=Prop()
    for x in (-.6,.6): P.box([x,.04,0],[.04,.04,.45],.012,WOOD,.1,res=.014,tris=50)
    for k in range(6): P.box([.03*((k*5)%3-1),.095+k*.03,.02*((k*3)%3-1)],[.9,.013,.45],.006,PLY if k%2 else 0xcfa862,.12,res=.012,tris=60)
    P.save('kit/ply.glb')
def mound_():
    P=Prop(); f=lambda p:np.maximum(su(su(ell(p,[0,.0,0],[2.3,1.25,1.9]),ell(p,[1.2,0,.6],[1.4,.8,1.2]),.4),ell(p,[-1.1,0,-.7],[1.3,.7,1.1]),.4),-p[:,1])
    P.sdf(f,[-2.7,0,-2.3],[2.9,1.4,2.2],SOIL,.02,res=.05,tris=3500); P.save('kit/mound.glb')
def hero_():                                           # 움직이는 주인공: 몸통·팔 2·다리 2로 나눠 빚는다 (관절이 원점)
    SK=0xffd7b5; top=0xf4c20d; bot=0x2f5f9a; B=Prop()
    B.sdf(lambda p:ell(p,[0,.86,0],[.27,.255,.25]),[-.3,.58,-.3],[.3,1.14,.3],SK,.12,res=.012,tris=5000)
    for sx in (-1,1):
        B.sdf(lambda p,sx=sx:ell(p,[sx*.105,.845,.232],[.034,.05,.02]),[sx*.105-.05,.78,.2],[sx*.105+.05,.91,.27],0x2a1c18,.7,res=.005,tris=300)
        B.sdf(lambda p,sx=sx:ell(p,[sx*.105+.012,.865,.25],[.011,.013,.008]),[sx*.105-.01,.84,.23],[sx*.105+.03,.89,.27],0xffffff,.9,res=.003,tris=120)
        B.sdf(lambda p,sx=sx:ell(p,[sx*.17,.775,.19],[.045,.026,.02]),[sx*.17-.06,.74,.16],[sx*.17+.06,.81,.23],0xf7a69a,.1,res=.006,tris=150)
        B.sdf(lambda p,sx=sx:ell(p,[sx*.272,.84,0],[.03,.05,.04]),[sx*.27-.05,.78,-.06],[sx*.27+.05,.9,.06],SK,.12,res=.008,tris=150)
    B.sdf(lambda p:ell(p,[0,.765,.245],[.03,.012,.012]),[-.04,.74,.22],[.04,.79,.27],0xc8605a,.3,res=.004,tris=120)
    hair=lambda p:np.maximum(su(su(ell(p,[0,.93,-.03],[.295,.24,.285]),ell(p,[.1,1.0,.16],[.16,.1,.13]),.05),ell(p,[-.13,.99,.15],[.14,.1,.12]),.05),-(ell(p,[0,.80,.2],[.235,.2,.2])))
    B.sdf(lambda p:hair(p)-.008,[-.35,.64,-.35],[.35,1.22,.35],0x5a3420,.25,res=.012,tris=9000)
    B.sdf(lambda p:su(ell(p,[0,.43,0],[.2,.23,.15]),ell(p,[0,.3,0],[.19,.12,.14]),.05),[-.24,.16,-.2],[.24,.68,.2],top,.15,res=.012,tris=3000)
    B.box([0,.44,-.19],[.14,.16,.08],.06,0xe8642a,.2,res=.012,tris=600); B.box([0,.34,-.27],[.09,.06,.03],.025,0xd2551f,.2,res=.008,tris=200)
    B.save('kit/h_body.glb')
    for sx,nm in ((-1,'R'),(1,'L')):
        A=Prop(); sh=np.array([sx*.2,.56,0.])
        A.sdf(lambda p,sx=sx:cone(p,[sx*.2,.56,0],[sx*.27,.33,.03],.062,.05),[min(sx*.2,sx*.27)-.12,.26,-.1],[max(sx*.2,sx*.27)+.12,.64,.12],top,.15,res=.01,tris=500)
        A.sdf(lambda p,sx=sx:ell(p,[sx*.275,.3,.035],[.05,.05,.05]),[sx*.275-.06,.24,-.03],[sx*.275+.06,.36,.1],SK,.12,res=.008,tris=200)
        A.V=[v-sh for v in A.V]; A.save('kit/h_arm%s.glb'%nm)
        Lg=Prop(); hp=np.array([sx*.09,.24,0.])
        Lg.sdf(lambda p,sx=sx:cone(p,[sx*.09,.24,0],[sx*.095,.07,0],.085,.07),[sx*.09-.1,.04,-.1],[sx*.09+.1,.3,.1],bot,.15,res=.01,tris=500)
        Lg.sdf(lambda p,sx=sx:ell(p,[sx*.098,.04,.035],[.075,.045,.115]),[sx*.098-.08,0,-.09],[sx*.098+.08,.09,.16],0xe8452e,.3,res=.008,tris=400)
        Lg.V=[v-hp for v in Lg.V]; Lg.save('kit/h_leg%s.glb'%nm)
def data_():                                           # 놓는 자리 + 걷는 자료
    pi=np.pi; inst=[['bldg',0,0,0,0],['stair',-3.4,F[0],-2.15,0],['stair',3.4,F[1],2.15,pi]]; sol=[]; S=lambda x0,z0,x1,z1,y0=-1,y1=99: sol.append([round(v,3) for v in (min(x0,x1),min(z0,z1),max(x0,x1),max(z0,z1),y0,y1)])
    for x in X:
        for z in Z: S(x-.2,z-.2,x+.2,z+.2,0,F[2]+.9)
    for f in (1,2):
        y=F[f]; t=.07; S(-RX-t,-RZ-t,RX+t,-RZ+t,y-.4,y+1.2); S(-RX-t,RZ-t,RX+t,RZ+t,y-.4,y+1.2); S(-RX-t,-RZ,-RX+t,RZ,y-.4,y+1.2); S(RX-t,-RZ,RX+t,RZ,y-.4,y+1.2)
    t=.06; y=F[1]
    S(HA[0]-.1,HA[3]+.06-t,HA[2]+.1,HA[3]+.06+t,F[0]+.0,y+1.2); S(HA[0]-.1,HA[1]-.06-t,HA[2]+.1,HA[1]-.06+t,F[0],y+1.2); S(HA[0]-.06-t,HA[1]-.1,HA[0]-.06+t,HA[3]+.1,y-.4,y+1.2)
    S(HA[2]-.02,HA[1],HA[2]+.1,HA[3],F[0]-.2,y-.45)           # 1층에서 계단 밑으로 못 들어가게
    y=F[2]
    S(HB[0]-.1,HB[1]-.06-t,HB[2]+.1,HB[1]-.06+t,F[1],y+1.2); S(HB[0]-.1,HB[3]+.06-t,HB[2]+.1,HB[3]+.06+t,F[1],y+1.2); S(HB[2]+.06-t,HB[1]-.1,HB[2]+.06+t,HB[3]+.1,y-.4,y+1.2)
    S(HB[0]-.1,HB[1],HB[0]+.02,HB[3],F[1]-.2,y-.45)
    S(1.7,-3.14,4.5,-2.86,0,F[0]+1.1)                          # 벽돌벽
    for x in (2.4,3.6):
        for z in (-2.1,-.9): S(x-.07,z-.07,x+.07,z+.07,F[1]-.3,F[2])
    floors=[{'y':F[0],'r':[-SX-.25,-SZ-.25,SX+.25,SZ+.25],'holes':[]},{'y':F[1],'r':[-SX,-SZ,SX,SZ],'holes':[HA]},{'y':F[2],'r':[-SX,-SZ,SX,SZ],'holes':[HB]}]
    ramps=[{'r':[-3.4,-2.7,.95,-1.6],'x0':-3.4,'y0':F[0],'x1':.8,'y1':F[1]},{'r':[-.95,1.6,3.4,2.7],'x0':3.4,'y0':F[1],'x1':-.8,'y1':F[2]}]
    obb=[]
    def put(n,x,y,z,ry,hx,hz,h=3,solid=True,off=(0,0)):     # 돌려 놓은 물건은 돌린 상자 그대로 막는다
        inst.append([n,x,y,z,round(ry,3)]); c,sn=np.cos(ry),np.sin(ry)
        if solid: obb.append([round(v,3) for v in (x+off[0]*c+off[1]*sn,z-off[0]*sn+off[1]*c,hx,hz,ry,y-.3,y+h)])
    FX0,FX1,FZ0,FZ1=-14.,14.,-10.,11.; GX0,GX1=4.,8.           # 울타리와 출입구
    for i in range(14):
        x=FX0+1+i*2; inst.append(['fence',x,0,FZ0,0])
        if not (GX0<=x<=GX1): inst.append(['fence',x,0,FZ1,round(pi,3)])
    for i in range(10): z=FZ0+1+i*2+.5; inst.append(['fence',FX0,0,z,round(pi/2,3)]); inst.append(['fence',FX1,0,z,round(-pi/2,3)])
    S(FX0,FZ0-.1,FX1,FZ0+.1); S(FX0,FZ1-.1,GX0-.15,FZ1+.1); S(GX1+.15,FZ1-.1,FX1,FZ1+.1); S(FX0-.1,FZ0,FX0+.1,FZ1); S(FX1-.1,FZ0,FX1+.1,FZ1)
    inst.append(['gate',6,0,FZ1,0]); S(3.7,FZ1-.2,4.08,FZ1+.2); S(7.92,FZ1-.2,8.3,FZ1+.2)
    # 구역: 출입구 옆 차량 구역(세륜시설→주차장)과 보행 안전통로를 갈라 놓고, 사무실은 출입구 쪽, 자재는 뒤쪽 야적장
    PK=[8.9,5.6,13.7,10.4]; WS=[5.7,8.9,7.9,10.7]; WALK=[[4.8,11.4],[4.8,6.0],[0,6.0],[0,3.75]]; YARD=[-13.4,-9.4,-8.0,-.6]
    put('office',-12.2,0,6.4,pi/2,3.05,1.3,2.8); put('scaffold',-6.0,0,-1.3,pi/2,1.06,.75,5.1); put('scaffold',-6.0,0,1.3,pi/2,1.06,.75,5.1)
    inst.append(['fig_worker',-6.0,2.27,1.25,1.4])
    put('bricks',-11.6,0,-6.6,.1,.6,.55,1); put('bricks',-11.7,0,-5.1,-.08,.6,.55,1); put('cement',-11.6,0,-3.4,.05,.6,.55,1); put('rebar',-10.4,0,-8.6,.03,2.05,.2,.4); put('pipes',-10.2,0,-1.5,-.04,1.65,.16,.4)
    put('ply',-2.9,F[2],-.4,.12,.95,.5,.4); put('rebar',1.2,F[2],-2.1,0,2.05,.2,.4); put('bricks',3.6,F[0],.9,.2,.6,.55,1); put('ply',7.0,0,1.2,.3,.95,.5,.4)
    put('mound',10.2,0,-6.4,.3,2.3,1.9,1.3); put('excavator',8.4,0,-4.4,-1.0,1.35,2.2,3.0,off=(-.15,.1)); put('car',12.5,0,8.0,pi,1.1,2.32,1.45)
    put('rail',10.9,0,5.2,0,1.92,.09,1.1); put('rail',5.2,0,-7.6,0,1.92,.09,1.1)
    for x,z in ((3.6,12.3),(8.4,12.3),(5.55,9.9),(5.55,8.4),(5.55,6.9),(8.6,5.2),(13.3,5.2),(-8.4,-2.4),(-5.4,-4.4),(4.3,-7.6)): put('cone',x,0,z,x,.17,.17,.7)
    put('sign',2.9,0,11.9,.3,.25,.2,1.9); put('sign',-7.9,0,-8.9,.9,.25,.2,1.9); put('sign',8.3,0,4.6,-.4,.25,.2,1.9)
    inst.append(['fig_worker',3.0,F[1],-.2,-.6]); inst.append(['fig_worker',-9.4,0,-5.6,1.9]); S(2.75,-.45,3.25,.05,F[1]-.3,F[1]+1.2); S(-9.65,-5.85,-9.15,-5.35,-.3,1.2)
    for x,z,s in ((-16.5,-7,1.1),(-17,2,1.25),(-16.2,9.5,1.0),(-9,-13,1.2),(1,-13.5,1.05),(11,-12.8,1.25),(17,-6,1.1),(17.3,3.5,1.2),(-11,15.5,1.1),(13.5,16,1.15),(-2,16.2,.95),(17.5,11,1.0)):
        inst.append(['tree',x,0,z,round(x*1.7,2),s]); S(x-.25,z-.25,x+.25,z+.25)
    json.dump({'inst':inst,'floors':floors,'ramps':ramps,'solids':sol,'obb':obb,'F':F,'X':X,'Z':Z,'slab':[SX,SZ],'rail':[RX,RZ],'HA':HA,'HB':HB,'fence':[FX0,FZ0,FX1,FZ1],'gate':[GX0,GX1],'park':PK,'wash':WS,'walk':WALK,'yard':YARD},open('kit/site.json','w'),separators=(',',':')); print('site.json inst',len(inst),'solids',len(sol))
if __name__=='__main__':
    for k in sys.argv[1:]: globals()[k+'_']()
