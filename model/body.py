# 과락도 사람 만들기: 뼈대는 같은 이름을 쓰고, 몸은 거리장(SDF)으로 빚어 그물로 바꾼다
import numpy as np, json, struct, sys, copy
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
import fast_simplification as fs
from skel import load, world
KEEP=['RootNode','Bip01','Bip01 Pelvis','Bip01 Spine','Bip01 Spine1','Bip01 Spine2','Bip01 Neck','Bip01 Head']+[f'Bip01 {s} {b}' for s in 'LR' for b in ['Clavicle','UpperArm','Forearm','Hand','Finger0','Finger01','Finger1','Finger11','Finger2','Finger21','Finger3','Finger31','Finger4','Finger41','Thigh','Calf','Foot','Toe0']]
def skeleton(pr):
    j,_=load('/home/claude/model/c3.glb'); N=j['nodes']; out=[]; idx={}
    def f(n):
        if 'Spine' in n: return pr['spine']
        if n.endswith('Neck'): return pr['spine']
        if n.endswith('Head'): return pr['neck']
        if 'Clavicle' in n: return pr['sh']
        if 'UpperArm' in n: return pr['sh']
        if 'Forearm' in n or n.endswith('Hand'): return pr['arm']
        if 'Finger' in n: return pr['hand']
        if 'Thigh' in n: return pr['hipw']
        if 'Calf' in n: return pr['leg']
        if 'Foot' in n: return pr['leg']
        return .9
    def go(i,p):
        n=N[i]; nm=n.get('name')
        if nm not in KEEP: return
        t=np.array(n.get('translation',[0,0,0]),float)*f(nm); k=len(out); out.append({'name':nm,'translation':t.tolist(),'rotation':n.get('rotation',[0,0,0,1]),'children':[]}); idx[nm]=k
        if p is not None: out[p]['children'].append(k)
        for c in n.get('children',[]): go(c,k)
    go(j['scenes'][0]['nodes'][0],None); 
    W=world({'nodes':out,'scenes':[{'nodes':[0]}]}); low=W['Bip01 L Toe0'][1,3]-.018; out[idx['Bip01']]['translation'][1]-=low
    W=world({'nodes':out,'scenes':[{'nodes':[0]}]}); return out,idx,W
# ---------- 거리장 ----------
def ell(p,c,r,R=None):
    q=p-np.asarray(c); 
    if R is not None: q=q@R
    r=np.asarray(r); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/r**2,axis=1); return k0*(k0-1)/np.maximum(k1,1e-6)
def cone(p,a,b,ra,rb,sq=None):
    a=np.asarray(a,float); b=np.asarray(b,float); d=b-a; q=p-a; h=np.clip(q@d/(d@d),0,1); v=q-h[:,None]*d
    if sq is not None: v=v/np.asarray(sq)
    return np.linalg.norm(v,axis=1)-(ra+(rb-ra)*h)
def rbox(p,c,h,r,R=None):
    q=p-np.asarray(c)
    if R is not None: q=q@R
    q=np.abs(q)-(np.asarray(h)-r); return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
def su(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)
def rot(ax,a):
    c,s=np.cos(a),np.sin(a); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
class Mesh:
    def __init__(s): s.V=[];s.N=[];s.U=[];s.C=[];s.J=[];s.W=[];s.F=[];s.n=0; s.fV=[];s.fN=[];s.fU=[];s.fF=[]
    def add(s,v,n,f,pal,sway,J,W,ao=None):
        m=len(v); s.V.append(v); s.N.append(n); p=np.broadcast_to(np.asarray(pal,float),(m,)); s.U.append(np.stack([p,np.broadcast_to(np.asarray(sway,float),(m,))],1)); s.C.append(np.ones(m) if ao is None else ao); s.J.append(J); s.W.append(W); s.F.append(f+s.n); s.n+=m
def grid(fn,lo,hi,res):
    lo=np.asarray(lo,float); hi=np.asarray(hi,float); n=np.ceil((hi-lo)/res).astype(int)+1; ax=[lo[i]+res*np.arange(n[i]) for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3); out=np.empty(len(G),np.float32)
    for i in range(0,len(G),400000): out[i:i+400000]=fn(G[i:i+400000])
    return out.reshape(n),lo
def surf(fn,lo,hi,res,tris):
    D,o=grid(fn,lo,hi,res); v,f,_,_=marching_cubes(D,0,spacing=(res,)*3); f=f[:,::-1]
    if len(f)>tris: v,f=fs.simplify(v.astype(np.float32),f.astype(np.int64),1-tris/len(f),agg=4)
    v=v+o; e=res*.6; n=np.stack([fn(v+np.eye(3)[k]*e)-fn(v-np.eye(3)[k]*e) for k in range(3)],1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    g=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); 
    if (np.einsum('ij,ij->i',g,n[f[:,0]])>0).mean()<.5: f=f[:,::-1]
    return v,n,f
def seg(p,a,b): d=b-a; h=np.clip((p-a)@d/max(d@d,1e-9),0,1); return np.linalg.norm(p-a-h[:,None]*d,axis=1)

def split(v,n,f,g):          # g=0 인 선을 따라 삼각형을 자른다
    d=g(v); d=np.where(np.abs(d)<1e-7,1e-7,d); s=d[f]>0; k=s.sum(1); keep=f[(k==0)|(k==3)]; cut=f[(k==1)|(k==2)]; V=list(v);N=list(n);F=[]; mem={}
    def mid(a,b):
        q=(min(a,b),max(a,b))
        if q not in mem: t=d[a]/(d[a]-d[b]); m=n[a]+(n[b]-n[a])*t; mem[q]=len(V); V.append(v[a]+(v[b]-v[a])*t); N.append(m/(np.linalg.norm(m)+1e-9))
        return mem[q]
    for t in cut:
        p=d[t]>0; i=[j for j in range(3) if p[j]==(p.sum()==1)][0]; a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; x=mid(a,b); y=mid(a,c); F+=[[a,x,y],[x,b,c],[x,c,y]]
    f2=np.concatenate([keep,np.array(F,int).reshape(-1,3)]); return np.array(V),np.array(N),f2
def layers(v,n,f,base,ls):      # [( [g...], 색 ), ...]  모두 음수인 곳이 그 색
    for gs,_ in ls:
        near=np.ones(len(f),bool)
        for g in gs: near&=(g(v)[f]<0).any(1)
        a,b=f[~near],f[near]
        for g in gs: v,n,b=split(v,n,b,g); m=(g(v)[b]<1e-6).any(1)
        f=np.concatenate([a,b])
    c=v[f].mean(1); col=np.full(len(f),base)
    for gs,k in ls: m=np.ones(len(f),bool); [m.__iand__(g(c)<0) for g in gs]; col[m]=k
    # 색이 바뀌는 곳은 점을 나눈다
    key=f*16+col[:,None]; u,inv=np.unique(key.reshape(-1),return_inverse=True); return v[u//16],n[u//16],inv.reshape(-1,3),u%16
