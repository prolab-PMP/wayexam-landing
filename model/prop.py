# 소품 조각: 거리장으로 둥근 면을 만들고, 부품마다 색과 광택을 준다. 한 품목 = GLB 하나 (POSITION, NORMAL, COLOR_0[r,g,b,광택])
import numpy as np, json, struct, sys
sys.path.insert(0,'/home/claude/model')
from body import ell, cone, rbox, su, ss, rot, surf
def lin(h): c=np.array([(h>>16)&255,(h>>8)&255,h&255])/255.; return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
class Prop:
    def __init__(s): s.V=[];s.N=[];s.C=[];s.F=[];s.n=0
    def raw(s,v,n,f,col,g=0.,xf=None):
        for R,t in (xf or [(np.eye(3),np.zeros(3))]):
            R=np.asarray(R,float); m=len(v); s.V.append(v@R.T+np.asarray(t,float)); s.N.append(n@R.T); c=np.empty((m,4)); c[:,:3]=lin(col); c[:,3]=g; s.C.append(c); s.F.append((f if np.linalg.det(R)>0 else f[:,::-1])+s.n); s.n+=m
    def sdf(s,fn,lo,hi,col,g=0.,res=.02,tris=3000,xf=None):
        try: v,n,f=surf(fn,np.asarray(lo,float)-res*2,np.asarray(hi,float)+res*2,res,tris)
        except ValueError: print('  빈 조각',lo,hi,res); return None
        s.raw(v,n,f,col,g,xf); return v,n,f
    def plate(s,c,h,col,g=0.,R=None,xf=None):       # 얇은 판: 각진 상자
        c=np.asarray(c,float); h=np.asarray(h,float); V=[];N=[];F=[]
        for ax in range(3):
            for sg in (-1,1):
                u,w=[(1,2),(2,0),(0,1)][ax]; q=[]
                for a,b in ((-1,-1),(1,-1),(1,1),(-1,1)): p=np.zeros(3); p[ax]=sg*h[ax]; p[u]=a*h[u]; p[w]=b*h[w]; q.append(p)
                if sg<0: q=q[::-1]
                k=len(V); V+=q; nn=np.zeros(3); nn[ax]=sg; N+=[nn]*4; F+=[[k,k+1,k+2],[k,k+2,k+3]]
        V=np.array(V); N=np.array(N)
        if R is not None: V=V@np.asarray(R).T; N=N@np.asarray(R).T
        s.raw(V+c,N,np.array(F),col,g,xf)
    def box(s,c,h,r,col,g=0.,res=None,tris=600,R=None,xf=None):
        c=np.asarray(c,float); h=np.asarray(h,float)
        if h.min()<.0065: return s.plate(c,h,col,g,R,xf)
        res=min(res or .03,max(h.min()*.45,.003)); r=min(r,h.min()*.9); e=np.abs(np.asarray(R)@np.diag(h)).sum(1) if R is not None else h
        return s.sdf(lambda p:rbox(p,c,h,r,R),c-e,c+e,col,g,res,tris,xf)
    def tube(s,a,b,r,col,g=0.,n=12,cap=True,r2=None):
        a=np.asarray(a,float); b=np.asarray(b,float); r2=r if r2 is None else r2; d=b-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); w=np.cross(d,u); t=np.arange(n)*2*np.pi/n; ring=np.cos(t)[:,None]*u+np.sin(t)[:,None]*w
        v=np.concatenate([a+ring*r,b+ring*r2]); nn=np.concatenate([ring,ring]); f=[]
        for i in range(n): j=(i+1)%n; f+=[[i,j,n+i],[j,n+j,n+i]]
        s.raw(v,nn,np.array(f),col,g)
        if cap:
            for c0,rr,sg in ((a,r,-1),(b,r2,1)):
                if rr<1e-5: continue
                v=np.concatenate([[c0],c0+ring*rr]); nn=np.tile(d*sg,(n+1,1)); f=np.array([[0,1+i,1+(i+1)%n] if sg<0 else [0,1+(i+1)%n,1+i] for i in range(n)]); s.raw(v,nn,f,col,g)
    def save(s,path):
        V=np.concatenate(s.V).astype(np.float32); N=np.concatenate(s.N); N=(N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)).astype(np.float32); C=np.concatenate(s.C).astype(np.float32); F=np.concatenate(s.F).astype(np.uint32)
        bufs=[V.tobytes(),N.tobytes(),C.tobytes(),F.tobytes()]; off=np.cumsum([0]+[len(b) for b in bufs])
        j={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'COLOR_0':2},'indices':3}]}],
           'buffers':[{'byteLength':int(off[-1])}],'bufferViews':[{'buffer':0,'byteOffset':int(off[i]),'byteLength':len(bufs[i]),**({'target':34962} if i<3 else {'target':34963})} for i in range(4)],
           'accessors':[{'bufferView':0,'componentType':5126,'count':len(V),'type':'VEC3','min':V.min(0).tolist(),'max':V.max(0).tolist()},{'bufferView':1,'componentType':5126,'count':len(V),'type':'VEC3'},{'bufferView':2,'componentType':5126,'count':len(V),'type':'VEC4'},{'bufferView':3,'componentType':5125,'count':int(F.size),'type':'SCALAR'}]}
        js=json.dumps(j).encode(); js+=b' '*((4-len(js)%4)%4); bn=b''.join(bufs); bn+=b'\0'*((4-len(bn)%4)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(bn))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bn),0x004E4942)+bn); print(path.split('/')[-1],'tris',len(F),'kb',(28+len(js)+len(bn))//1024)
Ry=lambda a:rot('y',a); T=lambda *t:(np.eye(3),np.array(t,float))
STEEL=0xb9c0c4; RUST=0x8a5a3c; YEL=0xf2b705; ORG=0xf26a1b; WHT=0xf4f3ee; BLK=0x1d2125; WOOD=0xc9a46a; RED=0xd8352a
# ---------- 1. 라바콘 (높이 0.70m) ----------
def cone_():
    P=Prop(); P.box([0,.018,0],[.19,.018,.19],.014,BLK,0,res=.006,tris=500)
    body=lambda p:np.maximum(su(cone(p,[0,.03,0],[0,.70,0],.135,.032),cone(p,[0,.03,0],[0,.055,0],.16,.14),.02),-cone(p,[0,.6,0],[0,.72,0],.016,.02))
    band=lambda y0,y1,o=0.:(lambda p:np.maximum(body(p)-o,np.maximum(y0-p[:,1],p[:,1]-y1)))
    for y0,y1,col,g,o in [(.03,.30,ORG,.25,0),(.30,.40,WHT,.5,.0015),(.40,.50,ORG,.25,0),(.50,.58,WHT,.5,.0015),(.58,.72,ORG,.25,0)]: P.sdf(band(y0,y1,o),[-.17,y0,-.17],[.17,y1,.17],col,g,res=.007,tris=900)
    P.save('kit/cone.glb')
# ---------- 2. 경고 표지 (삼각 경고판 + 지주) ----------
def sign_():
    P=Prop(); P.box([0,.012,0],[.2,.012,.2],.008,0x3a4046,.6,res=.006,tris=300); P.tube([0,.02,0],[0,1.9,0],.03,STEEL,.75,n=14)
    for x,z in [(-.14,-.14),(.14,-.14),(-.14,.14),(.14,.14)]: P.tube([x,.024,z],[x,.036,z],.014,0x5a6066,.8,n=8)
    def tri(p,s,t):   # 꼭짓점이 위인 정삼각 판
        q=p-np.array([0,1.48,.036]); a=np.stack([q[:,1]-s*.577, -q[:,1]*.5-s*.289+np.abs(q[:,0])*.866-s*.0],1); d=np.maximum(-q[:,1]-s*.289, np.abs(q[:,0])*.866+q[:,1]*.5-s*.289); return np.maximum(d,np.abs(q[:,2])-t)-.012
    P.sdf(lambda p:tri(p,.56,.004),[-.4,1.2,.02],[.4,1.95,.06],BLK,.3,res=.008,tris=500); P.sdf(lambda p:tri(p-np.array([0,0,.006]),.44,.004),[-.4,1.2,.02],[.4,1.95,.07],YEL,.35,res=.008,tris=500)
    P.box([0,1.50,.052],[.022,.085,.004],.008,BLK,.3,res=.005,tris=200); P.sdf(lambda p:ell(p,[0,1.375,.052],[.026,.026,.006]),[-.03,1.34,.04],[.03,1.41,.06],BLK,.3,res=.004,tris=200)
    P.box([0,.98,.034],[.2,.075,.004],.012,WHT,.3,res=.006,tris=300); P.box([0,.98,.032],[.21,.085,.003],.014,0x2f6fb0,.3,res=.006,tris=300)
    for y in (1.3,1.62,.98): P.box([0,y,.012],[.04,.02,.022],.006,0x5a6066,.7,res=.005,tris=200)
    P.save('kit/sign.glb')
# ---------- 3. 안전난간 2칸 (상부 난간대 1.0m, 중간 난간대 0.5m, 발끝막이판 0.1m) ----------
def clamp(P,c,ax):   # 클램프: 직교하는 두 관을 무는 쇠붙이
    c=np.asarray(c,float); h={'x':[.045,.036,.036],'y':[.036,.045,.036],'z':[.036,.036,.045]}[ax]; P.box(c,h,.012,0x6d7479,.7,res=.007,tris=180); e=np.array({'x':[0,.05,0],'y':[0,0,.05],'z':[0,.05,0]}[ax]); P.tube(c+e*.6,c+e*1.15,.011,0x4a5055,.8,n=8)
def rail_():
    P=Prop(); L=1.8
    for i in range(3):
        x=(i-1)*L; P.box([x,.006,0],[.075,.006,.075],.004,0x6d7479,.7,res=.005,tris=200); P.tube([x,.01,0],[x,1.06,0],.0243,STEEL,.75,n=14); P.sdf(lambda p,x=x:ell(p,[x,1.06,0],[.0243,.012,.0243]),[x-.03,1.05,-.03],[x+.03,1.08,.03],0x8a9196,.7,res=.004,tris=200)
        for y in (1.0,.5): clamp(P,[x,y,.05],'x')
    for y in (1.0,.5): P.tube([-L-.12,y,.05],[L+.12,y,.05],.0243,STEEL,.75,n=14)
    P.box([0,.06,.036],[L+.05,.05,.009],.004,YEL,.2,res=.006,tris=500)
    for x in (-L*.5,L*.5): P.box([x,.06,.046],[.03,.05,.002],.002,BLK,.2,res=.004,tris=100)
    P.save('kit/rail.glb')
# ---------- 4. 강관비계 한 칸 (기둥 간격 1.8×1.2m, 띠장 1.8m 간격 2단, 작업발판·난간·발끝막이판·가새·밑받침) ----------
def scaffold_():
    P=Prop(); X=.9; Z=.6; H=4.6; r=.0243
    for x in (-X,X):
        for z in (-Z,Z):
            P.box([x,.02,z],[.16,.02,.12],.006,WOOD,0,res=.008,tris=200); P.box([x,.046,z],[.07,.005,.07],.003,0x5a6066,.7,res=.004,tris=150); P.tube([x,.05,z],[x,.2,z],.017,0x5a6066,.8,n=10); P.box([x,.2,z],[.04,.012,.04],.005,0x5a6066,.7,res=.004,tris=150); P.tube([x,.2,z],[x,H,z],r,STEEL,.75,n=12)
    for y in (.35,2.15,3.95):                      # 띠장(길이 방향)과 장선(폭 방향)
        for z in (-Z,Z):
            P.tube([-X-.15,y,z+np.sign(z)*.05],[X+.15,y,z+np.sign(z)*.05],r,STEEL,.75,n=12)
            for x in (-X,X): clamp(P,[x,y,z+np.sign(z)*.05],'x')
        for x in (-X,X):
            P.tube([x+np.sign(x)*.0,y+.05,-Z-.15],[x,y+.05,Z+.15],r,STEEL,.75,n=12)
    for y in (2.15,3.95):                           # 작업발판: 강제 발판 3장, 미끄럼 방지 구멍 줄
        for k in (-1,0,1):
            P.box([0,y+.1,k*.36],[X+.08,.022,.165],.008,0xaeb6ba,.65,res=.012,tris=400)
            for i in range(9): P.box([-X+.1+i*.2,y+.123,k*.36],[.06,.002,.11],.002,0x7d858a,.5,res=.004,tris=60)
        for x in (-X-.02,X+.02): P.tube([x,y+.075,-.54],[x,y+.075,.54],.012,0x6d7479,.7,n=8)
    for y in (2.15,3.95):                           # 바깥쪽 난간: 상부 0.95m, 중간 0.48m, 발끝막이판
        for h in (.48+.12,.95+.12): P.tube([-X-.15,y+h,Z+.05],[X+.15,y+h,Z+.05],r,YEL if h>.9 else STEEL,.6,n=12); [clamp(P,[x,y+h,Z+.05],'x') for x in (-X,X)]
        P.box([0,y+.12+.06,Z+.03],[X,.05,.008],.004,YEL,.2,res=.006,tris=300)
    a=np.array([-X,.4,Z+.1]); b=np.array([X,3.9,Z+.1]); P.tube(a,b,r,STEEL,.75,n=12); P.tube([X,.4,-Z-.1],[-X,3.9,-Z-.1],r,STEEL,.75,n=12)   # 가새
    for y in (.9,2.6): P.tube([X+.05,y,-Z],[X+.05,y,Z],r,STEEL,.75,n=12)                       # 끝 막음 수평재
    for i in range(12): P.tube([-X-.06,.62+i*.3,-.22],[-X-.06,.62+i*.3,.22],.014,0x8a9196,.7,n=8)     # 승강용 사다리
    for z in (-.22,.22): P.tube([-X-.06,.3,z],[-X-.06,4.3,z],.018,0x8a9196,.7,n=10)
    P.save('kit/scaffold.glb')

# ---------- 돌림체: (반지름, 축 위치) 윤곽을 축 둘레로 돌린다. 꺾임이 큰 곳은 모서리로 남긴다 ----------
def lathe(P,o,ax,prof,col,g=0.,n=28,cols=None):
    o=np.asarray(o,float); ax=np.asarray(ax,float); ax/=np.linalg.norm(ax); u=np.cross(ax,[0,1,0] if abs(ax[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); w=np.cross(ax,u); t=np.arange(n+1)*2*np.pi/n; ring=np.cos(t)[:,None]*u+np.sin(t)[:,None]*w
    pr=np.asarray(prof,float); sn=[]            # 구간 법선 (윤곽 평면에서)
    for i in range(len(pr)-1): d=pr[i+1]-pr[i]; m=np.array([d[1],-d[0]]); sn.append(m/(np.linalg.norm(m)+1e-9))
    for i in range(len(pr)-1):
        def nrm(k,i=i):
            j=i-1 if k==0 else i+1
            if 0<=j<len(sn) and sn[i]@sn[j]>.78: m=sn[i]+sn[j]; return m/np.linalg.norm(m)
            return sn[i]
        V=[];N=[]
        for k,(r,h) in enumerate((pr[i],pr[i+1])): m=nrm(k); V.append(o+ax*h+ring*r); N.append(ring*m[0]+ax*m[1])
        V=np.concatenate(V); N=np.concatenate(N); f=[]
        for a in range(n): f+=[[a,a+1,n+1+a],[a+1,n+2+a,n+1+a]]
        f=np.array(f); c=np.cross(V[f[0,1]]-V[f[0,0]],V[f[0,2]]-V[f[0,0]])
        if c@N[f[0,0]]<0: f=f[:,::-1]
        P.raw(V,N,f,cols[i] if cols else col,(g[i] if isinstance(g,(list,tuple)) else g))
def arc(c,r,a0,a1,n):  return [(c[0]+r*np.cos(a),c[1]+r*np.sin(a)) for a in np.linspace(a0,a1,n)]
def wheel(P,c,side,R=.33,W=.215,rim=.215,tyre=0x1c1e21,metal=0xd5dadd):
    s=side; pr=[(rim-.01,-W/2+.012)]+[(q[0],q[1]) for q in arc((R-.05,-W/2+.05),.05,np.pi,np.pi/2,6)]
    for k in (-.062,-.02,.02,.062): pr+=[(R,k-.006),(R-.012,k-.004),(R-.012,k+.004),(R,k+.006)]
    pr+=[(q[0],q[1]) for q in arc((R-.05,W/2-.05),.05,np.pi/2,0,6)][::1]; pr=[(r,h) for r,h in pr]
    pr=[(rim-.01,-W/2+.012)]+[(R-.05+.05*np.cos(a),-W/2+.05-.05*np.sin(a)) for a in np.linspace(np.pi/2,0,6)][::-1][::-1]
    pr=[(rim-.01,-W/2+.01),(R-.045,-W/2),(R-.012,-W/2+.012),(R,-W/2+.045)]
    for k in (-.05,0,.05): pr+=[(R,k-.014),(R-.011,k-.01),(R-.011,k+.01),(R,k+.014)]
    pr+=[(R,W/2-.045),(R-.012,W/2-.012),(R-.045,W/2),(rim-.01,W/2-.01)]
    lathe(P,c,[s,0,0],pr,tyre,.05,n=32)
    lathe(P,c,[s,0,0],[(rim,W/2-.012),(rim-.012,W/2-.004),(rim-.03,W/2-.02),(rim-.045,W/2-.05),(.07,W/2-.062),(.055,W/2-.03),(0,W/2-.03)],metal,.85,n=32)
    lathe(P,c,[s,0,0],[(rim-.06,W/2-.1),(0,W/2-.1)],0x2a2d31,.3,n=24); c=np.asarray(c,float)
    for k in range(5):
        a=k*2*np.pi/5; R_=rot('x',a); P.box(c+np.array([s*(W/2-.045),0,0])+R_@np.array([0,.125,0]),[.012,.09,.026],.01,metal,.85,res=.006,tris=160,R=R_)
    lathe(P,c,[s,0,0],[(.048,W/2-.028),(.04,W/2-.012),(0,W/2-.01)],0xaab1b6,.9,n=16)
# ---------- 5. 승용차 (세단 4.6 × 1.82 × 1.45m, 축거 2.7m) ----------
def car_(paint=0x3f7fb5):
    P=Prop(); ZA=1.35; WR=.33
    def cabq(p):
        q=p.copy(); t=np.clip((q[:,1]-.84)/.6,0,1); t=t*t*(3-2*t)*.6+t*.4; q[:,2]=(q[:,2]+.3-.2*t)/(1-.42*t)-.3; q[:,0]=q[:,0]/(1-.2*t); return q
    cab=lambda p:rbox(cabq(p),[0,1.06,-.3],[.82,.36,1.34],.24)
    low=lambda p:np.maximum(su(rbox(p,[0,.52,0],[.90,.25,2.27],.2),ell(p,[0,.66,-.05],[.9,.3,2.27]),.1),ell(p,[0,.55,0],[1.13,1.5,2.42]))
    arch=lambda p:np.minimum(*[np.maximum(np.hypot(p[:,1]-WR,p[:,2]-z)-.405,.52-np.abs(p[:,0])) for z in (-ZA,ZA)])
    body=lambda p:np.maximum(np.maximum(su(low(p),cab(p),.1),-arch(p)),.2-p[:,1])
    lo=[-1.0,.18,-2.4]; hi=[1.0,1.48,2.4]; P.sdf(body,lo,hi,paint,.62,res=.016,tris=30000)
    def patch(reg,col,g,o=.004,res=.007,tris=2500,lo_=None,hi_=None): P.sdf(lambda p:np.maximum(body(p)-o,reg(p)),lo_ or lo,hi_ or hi,col,g,res=res,tris=tris)
    bx=lambda c,h:(lambda p:np.max(np.abs(p-np.asarray(c,float))-np.asarray(h,float),axis=1))
    GL=0x1b2a33
    patch(lambda p:np.maximum(bx([0,1.14,.95],[.63,.21,.45])(p),-(cab(p)+.0)) if False else bx([0,1.13,1.0],[.6,.2,.5])(p),GL,1.,lo_=[-.7,.9,.45],hi_=[.7,1.4,1.6],tris=2500)      # 앞유리
    patch(bx([0,1.15,-1.62],[.58,.17,.42]),GL,1.,lo_=[-.7,.95,-2.1],hi_=[.7,1.4,-1.15],tris=2000)                                                             # 뒷유리
    for s in (-1,1):
        for z0,z1 in ((-.2,.62),(-1.12,-.28)): patch(bx([s*.75,1.14,(z0+z1)/2],[.2,.16,(z1-z0)/2]),GL,1.,lo_=[min(s*.5,s*.95),.95,z0-.05],hi_=[max(s*.5,s*.95),1.36,z1+.05],tris=1200)   # 옆유리
        patch(bx([s*.66,.68,2.2],[.2,.065,.2]),0xf4f6f2,.95,lo_=[min(s*.4,s*.95),.58,1.95],hi_=[max(s*.4,s*.95),.78,2.4],res=.008,tris=500)            # 전조등
        patch(bx([s*.66,.80,-2.22],[.22,.06,.2]),0xc8261e,.8,lo_=[min(s*.4,s*.95),.7,-2.4],hi_=[max(s*.4,s*.95),.9,-1.95],res=.008,tris=500)            # 후미등
        patch(bx([s*.8,.56,2.2],[.06,.022,.2]),0xf2a01e,.8,lo_=[min(s*.7,s*.95),.5,2.0],hi_=[max(s*.7,s*.95),.62,2.4],res=.006,tris=200)                # 방향지시등
        for z in (.66,-.24,-1.16): patch(bx([s*.8,.62,z],[.3,.3,.005]),0x16222c,.2,o=.0025,res=.006,tris=500,lo_=[min(s*.5,s*.95),.3,z-.03],hi_=[max(s*.5,s*.95),.95,z+.03])   # 문 틈
        for z in (-.08,-.98): P.box([s*.9,.84,z],[.012,.016,.07],.01,0xcfd5d8,.9,res=.005,tris=200)                                               # 손잡이
        P.sdf(lambda p,s=s:su(ell(p,[s*1.0,.99,.72],[.075,.055,.045]),cone(p,[s*.84,.94,.72],[s*.97,.98,.72],.022,.02),.02),[min(s*.8,s*1.1),.9,.62],[max(s*.8,s*1.1),1.06,.82],paint,.62,res=.007,tris=400)   # 거울
        patch(bx([s*.8,.27,0],[.3,.075,2.1]),0x22262a,.1,o=.003,tris=1500)                                                                         # 아래 검은 몰딩
    patch(bx([0,.6,2.3],[.36,.055,.2]),0x15191c,.3,lo_=[-.45,.5,2.1],hi_=[.45,.7,2.4],res=.008,tris=500)                                           # 그릴
    patch(bx([0,.34,2.3],[.62,.05,.2]),0x15191c,.2,lo_=[-.7,.26,2.0],hi_=[.7,.42,2.4],res=.008,tris=500)                                           # 아래 흡기구
    patch(bx([0,.86,1.42],[.8,.2,.004]),0x16222c,.2,o=.0025,res=.006,tris=500,lo_=[-.9,.7,1.38],hi_=[.9,1.0,1.46])                                  # 보닛 틈
    patch(bx([0,.9,-1.72],[.8,.2,.004]),0x16222c,.2,o=.0025,res=.006,tris=500,lo_=[-.9,.7,-1.76],hi_=[.9,1.05,-1.68])                               # 트렁크 틈
    for sg,y in ((1,.46),(-1,.62)): z=hit(body,[0,y,sg*3],[0,0,-sg])[2]; P.plate([0,y,z],[.26,.055,.006],0xf7f7f2,.4); P.plate([0,y,z+sg*.004],[.21,.034,.004],0x2b3a4a,.3)   # 번호판
    P.plate([0,.2,0],[.7,.012,1.95],0x15181b,0)
    for s in (-1,1):
        for z in (-ZA,ZA): wheel(P,[s*.775,WR,z],s,R=WR)
    P.tube([-.5,.26,-1.9],[-.5,.26,hit(body,[-.5,.4,-3],[0,0,1])[2]-.03],.032,0xaab1b6,.9,n=12)
    P.save('kit/car.glb')


def hit(fn,o,d,t1=3.,n=400):       # o에서 d 방향으로 가다 처음 만나는 겉면
    o=np.asarray(o,float); d=np.asarray(d,float); t=np.linspace(0,t1,n); v=fn(o+t[:,None]*d); k=np.argmax(v<0); return o+d*t[max(k-1,0)]
def obox(P,a,b,w,h,r,col,g=0.,res=.014,tris=900,w2=None,h2=None,up=(1,0,0)):     # a에서 b로 가는 상자 꼴 부재 (폭 w = up 방향, 높이 h)
    a=np.asarray(a,float); b=np.asarray(b,float); d=b-a; L=np.linalg.norm(d); d/=L; u=np.asarray(up,float); u=u-d*(u@d); u/=np.linalg.norm(u); v=np.cross(d,u); R=np.stack([u,v,d],1); c=(a+b)/2; w2=w if w2 is None else w2; h2=h if h2 is None else h2
    def fn(p):
        q=(p-c)@R; t=np.clip(q[:,2]/L+.5,0,1); hw=w+(w2-w)*t; hh=h+(h2-h)*t; e=np.stack([np.abs(q[:,0])-(hw-r),np.abs(q[:,1])-(hh-r),np.abs(q[:,2])-(L/2-r)],1); return np.linalg.norm(np.maximum(e,0),axis=1)+np.minimum(e.max(1),0)-r
    ext=np.abs(R)@np.array([max(w,w2),max(h,h2),L/2]); P.sdf(fn,c-ext,c+ext,col,g,res=res,tris=tris); return fn
def ram(P,a,b,rb=.065,rr=.036,k=.58,col=0x2b2f33):       # 유압 실린더: 통(barrel)과 반짝이는 로드
    a=np.asarray(a,float); b=np.asarray(b,float); m=a+(b-a)*k; d=(b-a)/np.linalg.norm(b-a); P.tube(a,m,rb,col,.45,n=16); P.tube(m-d*.03,m+d*.02,rb*1.12,0x16181a,.4,n=16); P.tube(m,b,rr,0xdfe4e7,1.,n=12)
    for q in (a,b): lathe(P,q-np.array([.07,0,0]),[1,0,0],[(0,0),(rb*.95,0),(rb*.95,.14),(0,.14)],0x3a3f44,.6,n=14)
# ---------- 6. 굴착기 (8톤급: 궤도 길이 2.9m, 폭 2.25m, 운전실 높이 2.75m, 붐 3.6m, 암 1.9m) ----------
def excavator_(Y=0xf2b21b,DK=0x2a2d31,GY=0x4a4f55):
    P=Prop(); GL=0x1b2a33
    # --- 하부: 궤도 두 줄, 구동륜·유동륜·롤러, 가운데 틀 ---
    HL=1.08; RR=.33; CY=.36; TW=.225
    def loop(p):   # 운동장 꼴 고리까지의 거리와 둘레 좌표
        z=p[:,2]; y=p[:,1]-CY; zc=np.clip(z,-HL,HL); d=np.hypot(z-zc,y)-RR; ang=np.arctan2(y,z-zc); s=np.where(np.abs(z)<HL,np.where(y>0,z,-z+2*HL+np.pi*RR),np.where(z>0,HL+RR*(np.pi/2-ang)*1.,HL*3+np.pi*RR+RR*(-np.pi/2-ang)%(2*np.pi)*0+RR*((np.pi*1.5-ang)%(2*np.pi)-np.pi))); return d,s
    for sx in (-1,1):
        X=sx*.9
        def belt(p,X=X):
            d,s=loop(p); g=.5+.5*np.cos(s*2*np.pi/.155); th=.026+.02*np.clip((g-.55)*6,0,1); return np.maximum(np.abs(d)-th,np.abs(p[:,0]-X)-TW)
        P.sdf(belt,[X-TW,-.03,-HL-RR-.06],[X+TW,CY+RR+.06,HL+RR+.06],0x24272a,.15,res=.012,tris=9000)
        for z,r in ((-HL,.29),(HL,.27)):
            lathe(P,[X-.12,CY,z],[1,0,0],[(0,0),(r,0),(r,.05),(r*.8,.07),(r*.8,.17),(r,.19),(r,.24),(0,.24)],GY if z>0 else 0x3a3f44,.5,n=24)
            for k in (-1,1): lathe(P,[X+k*(TW+.0),CY,z],[k,0,0],[(.0,-.03),(.12,-.03),(.1,.0),(.05,.02),(0,.02)],Y,.5,n=16)
            if z<0:
                for a in range(9): R_=rot('x',a*2*np.pi/9); P.box(np.array([X,CY,z])+R_@np.array([0,.3,0]),[.05,.035,.03],.01,0x3a3f44,.5,res=.009,tris=80,R=R_)
        for z in np.linspace(-HL+.35,HL-.35,5): lathe(P,[X-.13,.13,z],[1,0,0],[(0,0),(.095,0),(.095,.26),(0,.26)],0x3a3f44,.5,n=14)
        for z in (-.3,.4): lathe(P,[X-.1,CY+RR-.11,z],[1,0,0],[(0,0),(.06,0),(.06,.2),(0,.2)],0x3a3f44,.5,n=12)
        P.box([X,.3,0],[.14,.13,HL-.12],.05,Y,.45,res=.016,tris=500); P.box([X,.44,0],[.2,.02,HL-.25],.012,DK,.3,res=.012,tris=300)
    P.box([0,.42,0],[.78,.15,.62],.07,Y,.45,res=.02,tris=700); lathe(P,[0,.5,0],[0,1,0],[(0,0),(.58,0),(.58,.1),(.52,.12),(.52,.2),(0,.2)],DK,.5,n=36)
    for k in range(18): a=k*2*np.pi/18; P.tube([.55*np.cos(a),.6,.55*np.sin(a)],[.55*np.cos(a),.625,.55*np.sin(a)],.018,0x8a9196,.8,n=6)
    # --- 상부: 바닥판, 기관실, 균형추, 연료통, 운전실 ---
    U=.7
    P.box([0,U+.06,-.38],[1.08,.06,1.4],.03,DK,.35,res=.02,tris=700)
    eng=lambda p:np.maximum(rbox(p,[.08,U+.55,-1.12],[.98,.44,.6],.14),ell(p,[0,U+.5,-.4],[1.25,1.6,1.6]))
    P.sdf(eng,[-1.0,U+.1,-1.8],[1.1,U+1.05,-.4],Y,.5,res=.018,tris=5000)
    cw=lambda p:np.maximum(rbox(p,[0,U+.45,-1.72],[1.09,.45,.34],.22),ell(p,[0,U+.45,-.4],[1.3,1.4,1.72]))
    P.sdf(cw,[-1.15,U,-2.15],[1.15,U+.95,-1.3],GY,.4,res=.018,tris=4000)
    for x in (-.55,0,.55): P.plate([x,U+.42,hit(cw,[x,U+.42,-3],[0,0,1])[2]-.004],[.2,.05,.004],Y,.4)
    for i in range(6): P.plate([hit(eng,[3,U+.62,-1.25+i*.07*0],[-1,0,0])[0]+.003,U+.42+i*.065,-1.12],[.004,.018,.36],0x1a1c1f,.2)       # 기관실 옆 통풍구
    P.plate([hit(eng,[3,U+.9,-1.1],[-1,0,0])[0]+.003,U+.2,-1.12],[.004,.05,.5],DK,.3)
    P.box([.72,U+.4,-.05],[.33,.3,.52],.09,Y,.5,res=.016,tris=1500); P.plate([.72,U+.702,-.05],[.26,.004,.44],DK,.2); lathe(P,[.72,U+.7,-.3],[0,1,0],[(0,0),(.07,0),(.07,.03),(.05,.045),(0,.045)],0xc8261e,.5,n=14)
    P.tube([.45,U+.98,-1.2],[.45,U+1.5,-1.2],.045,0x3a3f44,.6,n=14); P.tube([.45,U+1.5,-1.2],[.45,U+1.58,-1.26],.045,0x3a3f44,.6,n=14)                    # 배기관
    C=np.array([-.62,U+.92,.3]); CH=np.array([.44,.82,.66])
    cabf=lambda p:rbox(p,C,CH,.1)
    P.sdf(cabf,C-CH,C+CH,Y,.5,res=.016,tris=6000); P.box(C+[0,CH[1]+.02,-.02],[.47,.03,.72],.025,DK,.4,res=.012,tris=500)
    bx=lambda c,h:(lambda p:np.max(np.abs(p-np.asarray(c,float))-np.asarray(h,float),axis=1))
    def cpatch(reg,col,g,lo,hi,o=.004): P.sdf(lambda p:np.maximum(cabf(p)-o,reg(p)),lo,hi,col,g,res=.008,tris=1500)
    cpatch(bx(C+[0,.12,.7],[.34,.58,.2]),GL,1.,C+[-.4,-.5,.5],C+[.4,.75,.7])                                   # 앞 유리
    cpatch(bx(C+[-.5,.2,.14],[.2,.45,.42]),GL,1.,C+[-.5,-.3,-.32],C+[-.3,.7,.6])                              # 문 유리(왼쪽)
    cpatch(bx(C+[.5,.3,0],[.2,.36,.5]),GL,1.,C+[.3,-.1,-.55],C+[.5,.7,.55])                                   # 오른쪽 유리
    cpatch(bx(C+[0,.3,-.7],[.3,.34,.2]),GL,1.,C+[-.35,-.1,-.7],C+[.35,.7,-.5])                                # 뒤 유리
    cpatch(bx(C+[-.5,-.2,.585],[.2,.62,.006]),0x16222c,.2,C+[-.5,-.85,.56],C+[-.38,.45,.61],o=.003); cpatch(bx(C+[-.5,-.2,-.31],[.2,.62,.006]),0x16222c,.2,C+[-.5,-.85,-.34],C+[-.38,.45,-.28],o=.003)   # 문 틈
    P.tube(C+[-.47,-.35,.52],C+[-.47,.3,.52],.014,0x16181a,.5,n=8); P.box(C+[-.455,-.12,.2],[.012,.014,.06],.008,0x16181a,.5,res=.005,tris=120)                     # 손잡이
    for x in (-.3,.3): P.box(C+[x,CH[1]+.085,.6],[.07,.05,.05],.02,DK,.4,res=.01,tris=200); P.plate(C+[x,CH[1]+.085,.652],[.055,.036,.003],0xfdf6d8,.95)            # 작업등
    P.tube(C+[-.52,.35,.72],C+[-.74,.42,.78],.012,DK,.4,n=8); P.box(C+[-.76,.47,.79],[.06,.1,.012],.01,DK,.5,res=.008,tris=150)                                    # 거울
    for z in (-.9,-1.6): P.tube([.98,U+1.0,z],[.98,U+1.22,z],.016,DK,.5,n=8)
    P.tube([.98,U+1.22,-.9],[.98,U+1.22,-1.6],.016,DK,.5,n=8)                                                                                                   # 난간
    for k in range(2): P.box([-.62,.5+k*.22,.98-k*.0],[.2,.015,.07],.01,DK,.3,res=.008,tris=120)                                                                # 발판
    # --- 작업 장치: 붐, 암, 버킷, 유압 실린더 ---
    X0=.22; F=np.array([X0,U+.38,.72]); K=np.array([X0,U+2.2,2.05]); B=np.array([X0,U+1.95,3.75]); A=np.array([X0,1.06,4.02]); Bt=B+(B-A)/np.linalg.norm(B-A)*.42
    P.box([X0,U+.3,.6],[.34,.2,.22],.05,Y,.5,res=.016,tris=500)
    for a,b,h,h2 in ((F,K,.17,.27),(K,B,.27,.13)): obox(P,a,b,.13,h,.035,Y,.5,res=.016,tris=1800,h2=h2)
    lathe(P,K-[.14,0,0],[1,0,0],[(0,0),(.3,0),(.3,.28),(0,.28)],Y,.5,n=22)
    obox(P,Bt,A,.1,.2,.03,Y,.5,res=.014,tris=1500,h2=.1)
    for q,r in ((F,.1),(B,.09),(A,.075)): lathe(P,q-[.17,0,0],[1,0,0],[(0,0),(r,0),(r,.34),(0,.34)],DK,.6,n=16)
    for sx in (-1,1): ram(P,[X0+sx*.2,U+.2,1.05],K+[sx*.2,-.42,-.38],.07,.04,.6)
    ram(P,K+[0,.34,-.15],Bt+[0,.02,0],.07,.04,.55); P.box(K+[0,.3,-.2],[.09,.08,.1],.03,Y,.5,res=.012,tris=200)
    Lk=A+np.array([0,.42,.3]); ram(P,B+[0,-.2,.36],Lk,.06,.034,.55)
    # 버킷: 둥근 등판과 옆판, 날 끝에 이빨 다섯
    Cb=A+np.array([0,-.384,-.288]); HWb=.4
    def bk(p):
        y=p[:,1]-Cb[1]; z=p[:,2]-Cb[2]; r=np.hypot(y,z); cyl=r-.5; opening=(-y*.35-z*.94)-.06; shell=np.maximum(np.maximum(cyl,-(r-.46)),-opening+.0); side=np.maximum(np.maximum(cyl,np.abs(np.abs(p[:,0]-X0)-HWb+.02)-.02),-opening*0-(opening)); return np.maximum(np.minimum(shell,np.maximum(cyl,np.abs(np.abs(p[:,0]-X0)-HWb+.02)-.02)),np.maximum(np.abs(p[:,0]-X0)-HWb,opening-.02 if False else -1e9))
    def bk(p):
        y=p[:,1]-Cb[1]; z=p[:,2]-Cb[2]; r=np.hypot(y,z); op=y*.6-z*.8-.03            # op>0 은 열린 쪽(기계 쪽 위)
        wall=np.maximum(r-.5,.455-r); sides=np.maximum(r-.5,HWb-.03-np.abs(p[:,0]-X0)); return np.maximum(np.maximum(np.minimum(wall,sides),op),np.abs(p[:,0]-X0)-HWb)
    P.sdf(bk,[X0-HWb,Cb[1]-.52,Cb[2]-.52],[X0+HWb,Cb[1]+.52,Cb[2]+.52],GY,.45,res=.012,tris=5000)
    for sx in (-1,1):
        P.box(A+[sx*.2,-.06,-.03],[.025,.12,.1],.02,GY,.45,res=.01,tris=160); P.box(Cb+np.array([sx*.2,.5,-.08]),[.025,.07,.07],.02,GY,.45,res=.01,tris=140)
        obox(P,Lk+[sx*.15,0,0],A+(Bt-A)*.22+[sx*.15,0,0],.02,.04,.015,DK,.5,res=.01,tris=200); obox(P,Lk+[sx*.2,0,0],Cb+np.array([sx*.2,.5,-.08]),.02,.04,.015,DK,.5,res=.01,tris=200)
    lipc=Cb+np.array([0,-.8,-.6])*.478; td=np.array([0,.6,-.8])
    for k in range(5): a=lipc+np.array([(k-2)*.17,0,0]); P.tube(a-td*.03,a+td*.15,.036,0xb9c0c4,.8,n=8,r2=.009)
    P.box(lipc+td*.0,[HWb,.022,.05],.012,0x3a3f44,.5,res=.01,tris=300,R=rot('x',np.arctan2(.6,.8)*0))
    P.box(K+[0,.0,.9],[.06,.05,.05],.02,DK,.4,res=.01,tris=150); P.plate(K+[0,-.02,.955]+np.array([0,0,0]),[.045,.035,.003],0xfdf6d8,.95)                 # 붐 작업등
    P.save('kit/excavator.glb')


# ---------- 미니어처 시험용: 머리 큰 인형, 둥근 나무, 받침, 짓고 있는 작은 건물 ----------
def figure_(kind='hero'):
    P=Prop(); SK=0xffd7b5; hero=kind=='hero'; top=0xf4c20d if hero else 0xf26a1b; bot=0x2f5f9a if hero else 0x3a4a5c
    head=lambda p:ell(p,[0,.86,0],[.27,.255,.25])
    P.sdf(head,[-.3,.58,-.3],[.3,1.14,.3],SK,.12,res=.012,tris=5000)
    for sx in (-1,1):
        P.sdf(lambda p,sx=sx:ell(p,[sx*.105,.845,.232],[.034,.05,.02]),[sx*.105-.05,.78,.2],[sx*.105+.05,.91,.27],0x2a1c18,.7,res=.005,tris=300)
        P.sdf(lambda p,sx=sx:ell(p,[sx*.105+.012,.865,.25],[.011,.013,.008]),[sx*.105-.01,.84,.23],[sx*.105+.03,.89,.27],0xffffff,.9,res=.003,tris=120)
        P.sdf(lambda p,sx=sx:ell(p,[sx*.17,.775,.19],[.045,.026,.02]),[sx*.17-.06,.74,.16],[sx*.17+.06,.81,.23],0xf7a69a,.1,res=.006,tris=150)
        P.sdf(lambda p,sx=sx:ell(p,[sx*.272,.84,0],[.03,.05,.04]),[sx*.27-.05,.78,-.06],[sx*.27+.05,.9,.06],SK,.12,res=.008,tris=150)
    P.sdf(lambda p:ell(p,[0,.765,.245],[.03,.012,.012]),[-.04,.74,.22],[.04,.79,.27],0xc8605a,.3,res=.004,tris=120)
    if hero:
        hair=lambda p:np.maximum(su(su(ell(p,[0,.93,-.03],[.295,.24,.285]),ell(p,[.1,1.0,.16],[.16,.1,.13]),.05),ell(p,[-.13,.99,.15],[.14,.1,.12]),.05),-(ell(p,[0,.80,.2],[.235,.2,.2])))
        P.sdf(hair,[-.33,.66,-.33],[.33,1.2,.33],0x5a3420,.25,res=.012,tris=5000)
    else:
        P.sdf(lambda p:np.maximum(ell(p,[0,.95,0],[.3,.24,.29]),.93-p[:,1]),[-.32,.9,-.32],[.32,1.22,.32],0xfdf6e8,.55,res=.012,tris=3000)
        lathe(P,[0,.925,.03],[0,1,0],[(0,0),(.35,0),(.35,.022),(.29,.03),(0,.03)],0xfdf6e8,.55,n=28); P.box([0,1.185,0],[.03,.012,.2],.01,0xfdf6e8,.55,res=.006,tris=200)
    body=lambda p:su(ell(p,[0,.43,0],[.2,.23,.15]),ell(p,[0,.3,0],[.19,.12,.14]),.05)
    P.sdf(body,[-.24,.16,-.2],[.24,.68,.2],top,.15,res=.012,tris=3000)
    if not hero:
        for y in (.36,.5): P.sdf(lambda p,y=y:np.maximum(body(p)-.004,np.abs(p[:,1]-y)-.022),[-.25,y-.03,-.2],[.25,y+.03,.2],0xe9edf0,.7,res=.006,tris=600)
    else:
        P.box([0,.44,-.19],[.14,.16,.08],.06,0xe8642a,.2,res=.012,tris=600); P.box([0,.34,-.27],[.09,.06,.03],.025,0xd2551f,.2,res=.008,tris=200)
        lathe(P,[-.13,.25,-.21],[1,0,0],[(0,0),(.05,0),(.05,.26),(0,.26)],0xf4efe2,.2,n=14)
    for sx in (-1,1):
        P.sdf(lambda p,sx=sx:cone(p,[sx*.2,.56,0],[sx*.27,.33,.03],.062,.05),[sx*.2-.12*1,.26,-.1],[sx*.27+.08,.64,.12],top,.15,res=.01,tris=500) if sx>0 else P.sdf(lambda p,sx=sx:cone(p,[sx*.2,.56,0],[sx*.27,.33,.03],.062,.05),[sx*.27-.08,.26,-.1],[sx*.2+.12,.64,.12],top,.15,res=.01,tris=500)
        P.sdf(lambda p,sx=sx:ell(p,[sx*.275,.3,.035],[.05,.05,.05]),[sx*.275-.06,.24,-.03],[sx*.275+.06,.36,.1],SK,.12,res=.008,tris=200)
        P.sdf(lambda p,sx=sx:cone(p,[sx*.09,.24,0],[sx*.095,.07,0],.085,.07),[sx*.09-.1,.04,-.1],[sx*.09+.1,.3,.1],bot,.15,res=.01,tris=500)
        P.sdf(lambda p,sx=sx:ell(p,[sx*.098,.04,.035],[.075,.045,.115]),[sx*.098-.08,0,-.09],[sx*.098+.08,.09,.16],0xe8452e if hero else 0x5a4030,.3,res=.008,tris=400)
    P.save('kit/fig_%s.glb'%kind)
def tree_():
    P=Prop(); P.sdf(lambda p:cone(p,[0,0,0],[0,1.3,0],.2,.12),[-.25,0,-.25],[.25,1.35,.25],0x9a6a42,.1,res=.02,tris=600)
    f=lambda p:su(su(ell(p,[0,2.1,0],[1.05,.95,1.0]),ell(p,[.55,1.65,.25],[.7,.6,.7]),.2),su(ell(p,[-.6,1.75,-.2],[.72,.62,.7]),ell(p,[.05,2.75,-.1],[.62,.55,.6]),.2),.2)
    P.sdf(f,[-1.5,.9,-1.4],[1.5,3.4,1.4],0x5fae52,.08,res=.035,tris=5000); P.save('kit/tree.glb')
def base_(R=8.4):
    P=Prop(); lathe(P,[0,-.7,0],[0,1,0],[(0,0),(R-.15,0),(R,.15),(R,.55),(R-.12,.7),(0,.7)],0x8fc46a,.05,n=96,cols=[0xb98a5a,0xb98a5a,0xa97c50,0x8fc46a,0x8fc46a])
    lathe(P,[0,0,0],[0,1,0],[(6.1,0),(5.9,.012),(0,.012)],0xe4cf9c,.03,n=72); P.save('kit/base.glb')
def build_():
    P=Prop(); CN=0xcfcac0; W=3.0; D=2.0; H=2.6
    P.box([0,.08,0],[W+.5,.08,D+.5],.04,0xbdb7ac,.1,res=.03,tris=500)
    for f in range(2):
        for x in (-W,0,W):
            for z in (-D,D): P.box([x,.16+f*H+H/2-.1,z],[.2,H/2-.1,.2],.03,CN,.1,res=.02,tris=260)
        P.box([0,.16+(f+1)*H-.1,0],[W+.35,.11,D+.35],.03,CN,.1,res=.03,tris=600)
    for x in (-W,0,W):
        for z in (-D,D):
            for a,b in ((-.1,-.1),(.1,-.1),(-.1,.1),(.1,.1)): P.tube([x+a,.16+2*H,z+b],[x+a,.16+2*H+.55,z+b],.014,0x9a5a3a,.3,n=6)
    for i in range(7):                       # 1층 옆벽: 쌓다 만 벽돌
        n=6-(i//2)
        for k in range(n): P.box([-W+.02,.22+i*.2,-D+.45+k*.56+(i%2)*.28],[.11,.09,.26],.02,0xb5533c if (i+k)%3 else 0xc26248,.1,res=.016,tris=70)
    for k in range(3): P.box([1.5,.16+H+.14+k*.0,-.3+k*.0],[1.2,.03,.9],.01,0xd9b77a,.1,res=.012,tris=120) if k==0 else None
    for k in range(4): P.box([W-.5,.24+k*.1,D+1.2],[.9,.045,.1],.015,0xd9b77a,.1,res=.014,tris=90)       # 각목 더미
    P.save('kit/build.glb')
if __name__=='__main__':
    for k in sys.argv[1:] or ['cone','sign','rail','scaffold']:
        a=k.split(':'); globals()[a[0]+'_'](*a[1:])
