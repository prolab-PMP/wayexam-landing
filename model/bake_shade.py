# 블렌더로 틈새 그늘(AO)을 계산해서 꼭짓점 색에 구워 넣는다 → 웹에서도 부드러운 음영
import bpy, json, struct, sys, numpy as np
from scipy.spatial import cKDTree
SRC='/home/claude/model/kit/'; DST='/home/claude/show/kit2/'
def rd(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); bn=b[20+jl+8:]; out=[]
    for a in j['accessors']:
        v=j['bufferViews'][a['bufferView']]; n={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]; dt=np.float32 if a['componentType']==5126 else np.uint32
        out.append(np.frombuffer(bn,dt,a['count']*n,v['byteOffset']).reshape(-1,n).copy())
    return j,out
def wr(p,j,arrs):
    bufs=[a.tobytes() for a in arrs]; js=json.dumps(j).encode(); js+=b' '*((4-len(js)%4)%4); bn=b''.join(bufs); bn+=b'\0'*((4-len(bn)%4)%4)
    open(p,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(bn))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bn),0x004E4942)+bn)
for n in sys.argv[sys.argv.index('--')+1:]:
    j0,(V0,N0,C0,F0)=rd(SRC+n+'.glb'); T=F0.reshape(-1,3).copy(); fn=np.cross(V0[T[:,1]]-V0[T[:,0]],V0[T[:,2]]-V0[T[:,0]]); bad=(fn*(N0[T[:,0]]+N0[T[:,1]]+N0[T[:,2]])).sum(1)<0; T[bad]=T[bad][:,[0,2,1]]; FX='/home/claude/tmp/kfix/'+n+'.glb'; wr(FX,j0,[V0,N0,C0,T.reshape(-1,1).astype(np.uint32)])
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48
    w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=1.6
    bpy.ops.import_scene.gltf(filepath=FX,merge_vertices=False); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data
    if n!='base' and not n.startswith('h_'): bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.002))
    m=bpy.data.materials.new('m'); m.use_nodes=True; me.materials.clear(); me.materials.append(m)
    ao=me.color_attributes.new('ao','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ao
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    sc.render.bake.target='VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    a=np.zeros(len(me.vertices)*4,np.float32); me.color_attributes['ao'].data.foreach_get('color',a); a=a.reshape(-1,4)[:,0]
    co=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); M=np.array(o.matrix_world); co=co@M[:3,:3].T+M[:3,3]; co=np.stack([co[:,0],co[:,2],-co[:,1]],1)
    j,(V,N,C,F)=rd(FX); d,i=cKDTree(co).query(V); k=a[i]
    f=(.42+.58*np.clip(k,0,1)**1.15)[:,None]; tint=np.array([1.0,.93,.86])   # 그늘은 살짝 따뜻하게
    C[:,:3]=C[:,:3]*(f+(1-f)*.18*tint)
    wr(DST+n+'.glb',j,[V,N,C,F.astype(np.uint32)]); print('BAKED',n,len(V),'match',round(float(d.max()),4),'flipped',int(bad.sum()),'ao',round(float(k.min()),2),round(float(k.mean()),2))
