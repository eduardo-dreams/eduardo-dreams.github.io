import bpy, bmesh, sys, json
from mathutils import Vector
src, outdir, name = sys.argv[-3], sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=src)
mesh = [o for o in bpy.data.objects if o.type == 'MESH'][0]
img = bpy.data.images['rooster_pixels']
for mat in bpy.data.materials:
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE': n.interpolation = 'Closest'  # crisp pixels in glTF (NEAREST sampler)
W, H = img.size; px = list(img.pixels)
me = mesh.data; uv = me.uv_layers.active.data
def face_col(p):
    us = [uv[li].uv for li in p.loop_indices]
    u = sum(x.x for x in us) / len(us); v = sum(x.y for x in us) / len(us)
    x = min(W - 1, int(u * W)); y = min(H - 1, int(v * H)); i = (y * W + x) * 4
    return px[i], px[i + 1], px[i + 2]
def kind(p):
    r, g, b = face_col(p)
    if (r + g + b) / 3 < 0.12: return 'pupil'
    if min(r, g, b) > 0.85: return 'shine'
    if g > r and b > r * 0.8: return 'teal'
    return 'other'
kinds = [kind(p) for p in me.polygons]

# stats in the web's normalised space: glTF (x, z, -y), centred on x/z, base at 0, 1 unit tall
vs = [mesh.matrix_world @ v.co for v in me.vertices]
G = [(v.x, v.z, -v.y) for v in vs]
minx, maxx = min(g[0] for g in G), max(g[0] for g in G)
miny, maxy = min(g[1] for g in G), max(g[1] for g in G)
minz, maxz = min(g[2] for g in G), max(g[2] for g in G)
s = 1 / (maxy - miny)
N = lambda g: ((g[0] - (minx + maxx) / 2) * s, (g[1] - miny) * s, (g[2] - (minz + maxz) / 2) * s)
def centroid(k):
    pts = [N(G[vi]) for p, kk in zip(me.polygons, kinds) if kk == k for vi in p.vertices]
    return [sum(c[i] for c in pts) / len(pts) for i in range(3)] if pts else None
eyeL = [N(G[vi]) for p, k in zip(me.polygons, kinds) if k == 'pupil' for vi in p.vertices if G[vi][0] < 0]
eyeR = [N(G[vi]) for p, k in zip(me.polygons, kinds) if k == 'pupil' for vi in p.vertices if G[vi][0] > 0]
avg = lambda pts: [round(sum(c[i] for c in pts) / len(pts), 4) for i in range(3)]
teal = [N(G[vi]) for p, k in zip(me.polygons, kinds) if k == 'teal' for vi in p.vertices]
other = [N(G[vi]) for p, k in zip(me.polygons, kinds) if k == 'other' for vi in p.vertices]
stats = {
  'eyes': [avg(eyeL), avg(eyeR)],
  'tail_max_y': round(max(t[1] for t in teal), 3), 'tail_max_z': round(max(t[2] for t in teal), 3),
  'head_min_z_above_0.55': round(min(o[2] for o in other if o[1] > 0.55), 3),
  'bbox_z': [round((minz - (minz + maxz) / 2) * s, 3), round((maxz - (minz + maxz) / 2) * s, 3)],
}
# horizontal slices of the body to find the neck (narrowest z-depth of non-tail parts)
for yy in [i / 20 for i in range(8, 20)]:
    sl = [o for o in other if abs(o[1] - yy) < 0.03]
    if sl: stats[f'slice_{yy:.2f}'] = [round(min(o[2] for o in sl), 3), round(max(o[2] for o in sl), 3), round(min(o[0] for o in sl), 3), round(max(o[0] for o in sl), 3)]
print(json.dumps(stats, indent=1))

def export(path):
    for o in bpy.data.objects: o.select_set(o == mesh)
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
export(f'{outdir}/{name}.glb')

if name == 'rooster-sitting':
    # closed-eyes variant: squash each pupil to a thin horizontal slit, hide the shine
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for side in (-1, 1):
        pf = [f for f, k in zip(bm.faces, kinds) if k == 'pupil' and f.calc_center_median().x * side > 0]
        sf = [f for f, k in zip(bm.faces, kinds) if k == 'shine' and f.calc_center_median().x * side > 0]
        verts = {v for f in pf for v in f.verts}
        c = sum((v.co for v in verts), Vector()) / len(verts)
        for v in verts: v.co.z = c.z + (v.co.z - c.z) * 0.12 - 0.6   # thin slit, a touch lower (lids down)
        for v in {v for f in sf for v in f.verts}: v.co = c + (v.co - c) * 0.001
    bm.to_mesh(me); bm.free(); me.update()
    export(f'{outdir}/{name}-asleep.glb')
