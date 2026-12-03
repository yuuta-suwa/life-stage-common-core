import bpy, time, sys
w,h,samples=int(sys.argv[-3]),int(sys.argv[-2]),int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# book-like object with PBR, marble floor, sun + sky
bpy.ops.mesh.primitive_cube_add(size=1); b=bpy.context.object; b.scale=(1.4,1.0,0.25)
m=bpy.data.materials.new("leather"); m.use_nodes=True; p=m.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value=(0.02,0.05,0.25,1); p.inputs["Roughness"].default_value=0.45; b.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=40); f=bpy.context.object
mf=bpy.data.materials.new("marble"); mf.use_nodes=True; pf=mf.node_tree.nodes["Principled BSDF"]; pf.inputs["Roughness"].default_value=0.08; f.data.materials.append(mf)
for i in range(12):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3,depth=6,location=((i%6-2.5)*3,6+(i//6)*4,3))
bpy.ops.object.light_add(type='SUN'); bpy.context.object.data.energy=4
w_=bpy.data.worlds.new("w"); sc.world=w_; w_.use_nodes=True
sky=w_.node_tree.nodes.new("ShaderNodeTexSky"); w_.node_tree.links.new(sky.outputs[0], w_.node_tree.nodes["Background"].inputs[0])
bpy.ops.object.camera_add(location=(0,-7,2.5), rotation=(1.25,0,0)); sc.camera=bpy.context.object
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=False
sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath='//out.png'
t=time.time(); bpy.ops.render.render(write_still=True); print("RENDER_SECONDS", round(time.time()-t,1), w, h, samples)
