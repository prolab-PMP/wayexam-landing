import json,struct,numpy as np
def load(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; return json.loads(b[20:20+n]), b[20+n+8:]
def qm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def world(j):
    W={}
    def go(i,P):
        x=j['nodes'][i]; M=np.eye(4); M[:3,:3]=qm(x.get('rotation',[0,0,0,1])); M[:3,3]=x.get('translation',[0,0,0]); W[x.get('name')]=P@M
        for c in x.get('children',[]): go(c,P@M)
    for r in j['scenes'][0]['nodes']: go(r,np.eye(4))
    return W
if __name__=='__main__':
    j,_=load('c3.glb'); W=world(j)
    for k,m in W.items():
        if k and not any(s in k for s in ['Mouth','lip','Lip','Blink','brow','Cheek','Mass','Can','Tong']): print(k,np.round(m[:3,3],3))
    j,_=load('/home/claude/game/a/worker.glb'); W=world(j); print({k:list(np.round(m[:3,3],3)) for k,m in W.items() if k and k.endswith(('Pelvis','Head','Foot','Hand'))})
    for f in ['c1','c6','p_g','worker']:
        j,_=load(f'/home/claude/game/a/{f}.glb'); print(f,[a for a in j.get('accessors',[])][:0], sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives']))
