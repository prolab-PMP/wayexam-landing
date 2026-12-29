import bpy, json, math, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=int(sys.argv[-1]) if sys.argv[-1].isdigit() else 40; sc.cycles.use_denoising=True; sc.render.resolution_x=1280; sc.render.resolution_y=860; sc.render.threads_mode='AUTO'; sc.cycles.max_bounces=4; sc.view_settings.view_transform='AgX' if 'AgX' in [i.identifier for i in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Filmic'; sc.view_settings.look='None'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception: pass
# 찰흙 재질: 꼭짓점 색 + 광택(알파)
m=bpy.data.materials.new('clay'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_type='GEOMETRY'
mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=0; mr.inputs['From Max'].default_value=1; mr.inputs['To Min'].default_value=.72; mr.inputs['To Max'].default_value=.28
nt.links.new(at.outputs['Color'],b.inputs['Base Color']); nt.links.new(at.outputs['Alpha'],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],b.inputs['Roughness'])
for k,v in (('Subsurface Weight',.12),('Subsurface Radius',(.6,.35,.25)),('Subsurface Scale',.05),('Coat Weight',.0)):
    if k in b.inputs: b.inputs[k].default_value=v
nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=38; nz.inputs['Detail'].default_value=3; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.035; bp.inputs['Distance'].default_value=.02; nt.links.new(nz.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
cache={}
for n,x,y,z,ry,s in json.load(open('/home/claude/show/layout.json')):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'/home/claude/model/kit/{n}.glb'); new=[o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type!='MESH': continue
        at.attribute_name=o.data.color_attributes[0].name if o.data.color_attributes else 'Color'; o.data.materials.clear(); o.data.materials.append(m)
        for p in o.data.polygons: p.use_smooth=True
        # glTF(y 위) → 블렌더(z 위): 들여오면서 이미 바뀌어 있다. 놓는 자리도 바꾼다
        o.location=Vector((x,-z,y)); o.rotation_mode='XYZ'; o.rotation_euler=(o.rotation_euler[0],o.rotation_euler[1],ry); o.scale=Vector((s[0],s[2],s[1]))
# 바닥판 바깥 배경
bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,-.72)); pl=bpy.context.object; pm=bpy.data.materials.new('bg'); pm.use_nodes=True; pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.93,.72,.55,1); pm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.9; pl.data.materials.append(pm)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1.0,.9,.78,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.6; sun.angle=math.radians(9); sun.color=(1,.93,.82); so=bpy.data.objects.new('sun',sun); sc.collection.objects.link(so); so.rotation_euler=(math.radians(52),0,math.radians(-38))
ar=bpy.data.lights.new('fill','AREA'); ar.energy=2500; ar.size=18; ar.color=(.85,.92,1); ao=bpy.data.objects.new('fill',ar); sc.collection.objects.link(ao); ao.location=(14,-6,14); ao.rotation_euler=(math.radians(40),math.radians(35),0)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; C=Vector((19,-27,17)); T=Vector((0.2,-0.4,1.2)); co.location=C; co.rotation_euler=(T-C).to_track_quat('-Z','Y').to_euler(); cam.lens=95; cam.sensor_width=36
cam.dof.use_dof=True; cam.dof.focus_distance=(T-C).length; cam.dof.aperture_fstop=.42
sc.render.filepath='/home/claude/tmp/blender.png'; bpy.ops.render.render(write_still=True); print('RENDERED')
