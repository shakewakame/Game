# 『最後の約束』レオ v2：イメージ図（art/concept/leo.jpg）に近づけた版（Blender 4.x / 5.x）
# 使い方：Blender の「Scripting」→「開く」でこのファイル → ▶。いまの場面は消えて、レオができる
#   顔の絵は同じフォルダの leo_face.png（leo_face_tex.py で作る）
# ゲームに入れるときの決まりは leo_base.py と同じ
#  ・正面は -Y、上は +Z。骨の名前（root/body/head/arm.R/arm.L/leg.R/leg.L）は変えない
#  ・Blade（ブレード）・Gun（銃）・Coat（外套）の名前は残す
import bpy, bmesh, math, os
from mathutils import Matrix, Vector

U = 0.02
HERE = os.path.dirname(os.path.abspath(bpy.context.space_data.text.filepath)) if bpy.context.space_data and getattr(bpy.context.space_data, 'text', None) else os.path.dirname(os.path.abspath(__file__))


def LIFT(up):
    """体を長くする：足首(3)から肩の上(24)までを 1.33 倍にのばし、それより上（頭）はそのまま持ち上げる"""
    if up <= 3:
        return up
    if up <= 24:
        return 3 + (up - 3) * 1.33
    return up + 21 * 0.33


def P(front, up, side):
    return Vector((side * U, -front * U, LIFT(up) * U))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(name, hexc, metal=0.0, rough=0.6, emit=None, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*srgb(hexc), 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1)
        b.inputs['Emission Strength'].default_value = 3.0
    if image:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(image)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m


MAT = {
    'coat': material('Coat', '#4f72b0'),
    'trim': material('Trim', '#dcb75e', metal=0.5, rough=0.4),
    'face': material('Face', '#fae8da', image=os.path.join(HERE, 'leo_face.png')),
    'skin': material('Skin', '#fce2d0'),
    'hair': material('Hair', '#1c1f2a', rough=0.55),
    'shirt': material('Shirt', '#1d1e25', rough=0.8),
    'boot': material('Boot', '#1f2027', rough=0.45),
    'blade': material('Blade', '#7fe8ff', emit='#7fe8ff'),
    'gun': material('Gun', '#eef1f6', metal=0.3, rough=0.3),
    'mark': material('Mark', '#4d7fc4', rough=0.4),
}

# ---------- 骨 ----------
arm_data = bpy.data.armatures.new('LeoRig')
rig = bpy.data.objects.new('LeoRig', arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
SH = 21.5    # 肩の高さ
HC = (0.0, 35.0, 0.0)   # 頭の中心（前・上・横）
HR = 10.5    # 頭の半径
BONES = {
    'root': (P(0, 0, 0), P(0, 4, 0), None),
    'body': (P(0, 8, 0), P(0, 24, 0), 'root'),
    'head': (P(0, 25, 0), P(0, 46, 0), 'body'),
    'arm.R': (P(0, SH, 8.6), P(0, 12, 9.6), 'body'),
    'arm.L': (P(0, SH, -8.6), P(0, 12, -9.6), 'body'),
    'leg.R': (P(0, 8, 3.2), P(0, 0.5, 3.2), 'root'),
    'leg.L': (P(0, 8, -3.2), P(0, 0.5, -3.2), 'root'),
}
# 髪の骨：ゲームの中で、動きに少し遅れてふわっとゆれる（根もとを中心にまわす）
HAIR_BONES = {'hair.F': (0, 58), 'hair.B': (180, 40), 'hair.R': (85, 40), 'hair.L': (-85, 40), 'hair.T': (0, 90), 'hair.A': (180, 86)}
for name, (az, el) in HAIR_BONES.items():
    a, e = math.radians(az), math.radians(el)
    f, u_, sd = HC[0] + HR * math.cos(e) * math.cos(a), HC[1] + HR * math.sin(e), HC[2] + HR * math.cos(e) * math.sin(a)
    BONES[name] = (P(f, u_, sd), P(f, u_ + 3, sd), 'head')
for name, (h, t, par) in BONES.items():
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = h, t
    if par:
        b.parent = arm_data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')


def attach(obj, bone):
    obj.parent = rig
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    pb = rig.pose.bones[bone]
    tail = rig.matrix_world @ pb.matrix @ Matrix.Translation((0, pb.bone.length, 0))
    obj.matrix_parent_inverse = tail.inverted()


def new_obj(name, bm, mat, bone, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    me.materials.append(MAT[mat])
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    attach(o, bone)
    return o


def prim(name, op, at, mat, bone, rot=(0, 0, 0), scale=(1, 1, 1), **kw):
    op(location=at, rotation=rot, **kw)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(MAT[mat])
    bpy.ops.object.shade_smooth()
    attach(o, bone)
    return o


def solidify(o, th):
    m = o.modifiers.new('厚み', 'SOLIDIFY')
    m.thickness = th * U
    m.offset = 1.0


def subsurf(o, lv=1):
    m = o.modifiers.new('なめらか', 'SUBSURF')
    m.levels = lv
    m.render_levels = lv


# ---------- 形をつくる道具 ----------
def loft(name, rings, mat, bone, n=28, cap_top=False):
    """輪を積み重ねて筒を作る。rings = [(上, 横の半径, 奥行きの半径, 前のすきま角度, 前へのずれ), ...]
       すきま角度が 0 なら閉じた筒、>0 なら正面が開いた筒（外套の前あき）"""
    bm = bmesh.new()
    prev = None
    for up, rx, ry, gap, df in rings:
        ring = []
        closed = gap <= 0
        cnt = n if closed else n + 1
        for k in range(cnt):
            th = (k / n) * math.tau if closed else gap + (math.tau - 2 * gap) * k / n
            ring.append(bm.verts.new(P(ry * math.cos(th) + df, up, rx * math.sin(th))))
        if prev:
            m = len(ring)
            for k in range(m if closed else m - 1):
                k2 = (k + 1) % m
                bm.faces.new((prev[k], prev[k2], ring[k2], ring[k]))
        prev = ring
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, mat, bone)


def ring_pt(up, rx, ry, th, df=0.0, out=0.0):
    return (math.cos(th) * (ry + out) + df, up, math.sin(th) * (rx + out))


def tube(name, pts, r, mat, bone, n=6, taper=False, flat=1.0, center=None):
    """点の列に沿って管を作る（金の縁取り・髪の束）。taper で先を細くとがらせる
       flat < 1 で平たく（center から外向きを厚みの向きにする）"""
    bm = bmesh.new()
    V = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(V):
        t = V[min(i + 1, len(V) - 1)] - V[max(i - 1, 0)]
        t.normalize()
        ref = (p - Vector(center)) if center else Vector((0, 1, 0))
        if abs(ref.normalized().dot(t)) > 0.95:
            ref = Vector((1, 0, 0))
        nrm = (ref - t * ref.dot(t)).normalized()
        bi = t.cross(nrm).normalized()
        k = 1 - i / (len(V) - 1)
        rr = r * ((k ** 0.45) * (0.35 + 0.65 * math.sin(min(1, (i + 1) / len(V) * 2.2) * math.pi / 2)) if taper else 1)
        ring = []
        for j in range(n):
            a = j / n * math.tau
            q = p + (bi * math.cos(a) + nrm * math.sin(a) * flat) * rr
            ring.append(bm.verts.new(P(*q)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(list(reversed(rings[0])))
    if taper:
        tip = bm.verts.new(P(*(V[-1] + (V[-1] - V[-2]).normalized() * r * 0.4)))
        for j in range(n):
            bm.faces.new((rings[-1][j], rings[-1][(j + 1) % n], tip))
    else:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, mat, bone)


def bez(p0, p1, p2, m=8):
    p0, p1, p2 = Vector(p0), Vector(p1), Vector(p2)
    return [tuple((1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2) for t in (i / m for i in range(m + 1))]


def sph(az, el, r, c=HC):
    """頭の中心から見た向き（az：正面0・横＋、el：上＋）と距離 r の点"""
    az, el = math.radians(az), math.radians(el)
    return (c[0] + r * math.cos(el) * math.cos(az), c[1] + r * math.sin(el), c[2] + r * math.cos(el) * math.sin(az))


# ---------- 足・ズボン ----------
for s, bone in ((3.2, 'leg.R'), (-3.2, 'leg.L')):
    o = loft('Boot.' + bone[-1], [(0, 2.6, 3.4, 0, 0.8), (1.6, 2.8, 3.6, 0, 0.8), (3.5, 2.5, 2.8, 0, 0.3), (6, 2.3, 2.3, 0, 0)], 'boot', bone, n=14)
    o.location.x += s * U
    loft('Leg.' + bone[-1], [(5.5, 2.0, 2.0, 0, 0), (9.5, 2.3, 2.3, 0, 0)], 'shirt', bone, n=10).location.x += s * U

# ---------- 体の中（黒いシャツ） ----------
loft('Shirt', [(7, 6.2, 5.0, 0, 0), (14, 6.0, 4.8, 0, 0), (21.5, 6.2, 4.4, 0, 0), (24, 3.0, 2.8, 0, 0)], 'shirt', 'body', n=20)

# ---------- 外套 ----------
COAT = [  # 上, 横の半径, 奥行きの半径, 前のすきま, 前へのずれ
    (23.6, 4.6, 3.8, 0.55, 0),
    (22.6, 7.4, 5.0, 0.44, 0),
    (21.0, 8.1, 5.6, 0.42, 0),
    (17.5, 7.8, 5.7, 0.40, 0.1),
    (14.0, 8.3, 6.3, 0.42, 0.3),
    (10.5, 9.6, 7.4, 0.48, 0.4),
    (8.5, 10.4, 8.0, 0.52, 0.45),
    (4.6, 11.6, 9.1, 0.6, 0.5),
]
coat = loft('Coat', COAT, 'coat', 'body', n=32)
solidify(coat, 0.5)
subsurf(coat)
# 前あきの金の縁取りと、すその縁取り
for sg in (1, -1):
    edge = [ring_pt(up, rx, ry, sg * gap, df, 0.25) for up, rx, ry, gap, df in COAT[1:]]
    tube('Piping.' + ('R' if sg > 0 else 'L'), edge[::-1], 0.32, 'trim', 'body')
    # ボタン（縁取りの少し外側）
    for up in (20, 17.5, 15, 12.5, 10):
        rx, ry, gap, df = 8.0, 5.8, 0.42, 0.2
        q = ring_pt(up, rx + (14 - up) * 0.08 if up < 14 else rx, ry, sg * (gap + 0.2), df, 0.45)
        prim('Button', bpy.ops.mesh.primitive_uv_sphere_add, P(*q), 'trim', 'body', radius=0.42 * U, segments=10, ring_count=6)
up, rx, ry, gap, df = COAT[-1]
hem = [ring_pt(up + 0.15, rx, ry, gap + (math.tau - 2 * gap) * k / 40, df, 0.3) for k in range(41)]
tube('Hem', hem, 0.32, 'trim', 'body')
hem2 = [ring_pt(up + 1.6, rx - 0.55, ry - 0.45, gap + 0.05 + (math.tau - 2 * gap - 0.1) * k / 40, df, 0.32) for k in range(41)]
tube('Hem2', hem2, 0.16, 'trim', 'body')

# 立ち襟（前が V に開く）と、上の縁取り
COL = [(22.8, 5.4, 4.4, 0.62, 0.2), (24.6, 5.2, 4.3, 0.55, 0.1), (26.4, 5.4, 4.5, 0.5, 0)]
col = loft('Collar', COL, 'coat', 'body', n=28)
solidify(col, 0.45)
up, rx, ry, gap, df = COL[-1]
tube('CollarTrim', [ring_pt(up, rx, ry, gap + (math.tau - 2 * gap) * k / 30, df, 0.25) for k in range(31)], 0.25, 'trim', 'body')
for sg in (1, -1):
    tube('CollarEdge', [ring_pt(u, rx_, ry_, sg * g, d_, 0.25) for u, rx_, ry_, g, d_ in COL[::-1]], 0.22, 'trim', 'body')

# 肩章
for s in (1, -1):
    o = prim('Epaulet', bpy.ops.mesh.primitive_cube_add, P(0, 23.0, s * 6.4), 'coat', 'body', size=1,
             rot=(0, math.radians(s * 22), 0), scale=(4.6 * U, 3.4 * U, 0.7 * U))
    m = o.modifiers.new('角を丸く', 'BEVEL'); m.width = 0.3 * U; m.segments = 2
    prim('EpauletTrim', bpy.ops.mesh.primitive_cube_add, P(0, 22.35 + 0, s * 8.25), 'trim', 'body', size=1,
         rot=(0, math.radians(s * 22), 0), scale=(0.5 * U, 3.5 * U, 0.8 * U))

# ---------- 腕（そで・折り返しの袖口・手） ----------
for s, bone in ((1, 'arm.R'), (-1, 'arm.L')):
    rings = []
    for i in range(6):
        t = i / 5
        up = SH - t * 7.5
        rings.append((up, 2.5 + t * 0.6, 2.5 + t * 0.6, 0, 0))
    sl = loft('Sleeve.' + bone[-1], rings, 'coat', bone, n=14)
    sl.location.x += s * (8.8 * U)
    # 少し外へ開く
    sl.rotation_euler.y = 0
    prim('Shoulder', bpy.ops.mesh.primitive_uv_sphere_add, P(0, SH - 0.2, s * 8.6), 'coat', bone, radius=2.75 * U, scale=(1, 1, 0.85), segments=16, ring_count=10)
    cx = s * 9.4
    cuff = loft('Cuff.' + bone[-1], [(12.6, 3.25, 3.25, 0, 0), (15.0, 3.35, 3.35, 0, 0)], 'coat', bone, n=14)
    cuff.location.x += cx * U
    for u in (12.6, 15.0):
        tube('CuffTrim', [(math.cos(a) * 3.45, u, cx + math.sin(a) * 3.45) for a in (k / 16 * math.tau for k in range(17))], 0.22, 'trim', bone)
    prim('Hand.' + bone[-1], bpy.ops.mesh.primitive_uv_sphere_add, P(0.3, 11.4, cx), 'skin', bone, radius=1.75 * U, segments=14, ring_count=10)

# ---------- 武器（右手）：白い柄＋水色の結晶の刃。銃は白い筒 ----------
hx = 9.4
blade_parts = []
bpy.ops.mesh.primitive_cylinder_add(location=P(1.5, 11.4, hx), rotation=(math.radians(90), 0, 0), radius=1.0 * U, depth=7 * U, vertices=12)
blade_parts.append(bpy.context.active_object)
blade_parts[-1].data.materials.append(MAT['gun'])
for k, (w, ln, a) in enumerate(((1.4, 22, 0), (1.0, 17, 7), (0.9, 14, -8))):
    bpy.ops.mesh.primitive_cone_add(location=P(5 + ln / 2, 11.4 + a * 0.12, hx + a * 0.08), rotation=(math.radians(-90), 0, math.radians(a)),
                                    radius1=w * U, radius2=0.05 * U, depth=ln * U, vertices=4)
    o = bpy.context.active_object
    o.scale.x = 0.35
    o.data.materials.append(MAT['blade'])
    blade_parts.append(o)
for o in blade_parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = blade_parts[0]
bpy.ops.object.join()
blade = bpy.context.active_object
blade.name = 'Blade'
attach(blade, 'arm.R')

gun = prim('Gun', bpy.ops.mesh.primitive_cylinder_add, P(4, 11.4, hx), 'gun', 'arm.R',
           rot=(math.radians(90), 0, 0), radius=1.3 * U, depth=10 * U, vertices=14)
gm = prim('GunMark', bpy.ops.mesh.primitive_cylinder_add, P(4.5, 11.4, hx), 'mark', 'arm.R',
          rot=(math.radians(90), 0, 0), radius=1.36 * U, depth=2.2 * U, vertices=14)
bpy.ops.object.select_all(action='DESELECT')
gun.select_set(True); gm.select_set(True)
bpy.context.view_layer.objects.active = gun
bpy.ops.object.join()
gun = bpy.context.active_object
gun.name = 'Gun'
attach(gun, 'arm.R')

# ---------- 首・頭 ----------
loft('Neck', [(23, 2.4, 2.3, 0, 0), (27, 2.4, 2.3, 0, 0)], 'skin', 'head', n=12)
bpy.ops.mesh.primitive_uv_sphere_add(location=P(*HC), radius=HR * U, segments=40, ring_count=28)
head = bpy.context.active_object
head.name = 'Head'
me = head.data
c = P(*HC)
# 頭の形：少し横長、下ぶくれのあごを少しすぼめる
for v in me.vertices:
    q = v.co.copy()           # 頭の中心からの位置（Blender の単位）
    x, y, z = q.x / (HR * U), q.y / (HR * U), q.z / (HR * U)
    x *= 1.04; y *= 0.96; z *= 0.95
    if z < 0:
        k = (-z) ** 2
        x *= 1 - 0.16 * k
        y *= 1 - 0.10 * k
        y -= 0.06 * k        # あごを少し前へ
    v.co = Vector((x, y, z)) * HR * U
# 顔の絵の貼り方：正面からまっすぐ貼る（後ろは髪で隠れる）
uvl = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
for poly in me.polygons:
    for li in poly.loop_indices:
        v = me.vertices[me.loops[li].vertex_index].co
        uvl.data[li].uv = (v.x / (HR * U * 1.04) * 0.5 + 0.5, v.z / (HR * U * 0.95) * 0.5 + 0.5)
me.materials.append(MAT['face'])
bpy.ops.object.shade_smooth()
attach(head, 'head')
# 耳
for s in (1, -1):
    prim('Ear', bpy.ops.mesh.primitive_uv_sphere_add, P(-0.8, 33.4, s * 10.6), 'skin', 'head', radius=1.6 * U,
         scale=(0.55, 1.0, 1.3), segments=12, ring_count=8)

# ---------- 髪 ----------
# 土台（頭をおおう帽子のような形）。顔の部分はくり抜く
bpy.ops.mesh.primitive_uv_sphere_add(location=P(-0.4, HC[1] + 0.9, 0), radius=HR * 1.09 * U, segments=36, ring_count=24)
cap = bpy.context.active_object
cap.name = 'Hair'
bm = bmesh.new(); bm.from_mesh(cap.data)
kill = []
for v in bm.verts:
    q = v.co / (HR * 1.09 * U)
    front, up, side = -q.y, q.z, q.x
    az = math.degrees(math.atan2(side, front)); el = math.degrees(math.asin(max(-1, min(1, up))))
    if (abs(az) < 72 and el < 32) or (abs(az) < 98 and el < -8) or el < -48:
        kill.append(v)
bmesh.ops.delete(bm, geom=kill, context='VERTS')
bm.to_mesh(cap.data); bm.free()
cap.scale = (1.06, 1.0, 1.0)
cap.data.materials.append(MAT['hair'])
bpy.ops.object.shade_smooth()
attach(cap, 'head')
solidify(cap, 0.4)

R0 = HR * 1.07
strands = []


def lock(az0, el0, az1, el1, puff, w, r_end=None, tw=0.0, m=8, bone='head'):
    """髪の束：根もと(az0, el0) から 先(az1, el1) へ、外へふくらみながら流れる"""
    r_end = r_end or R0 + 0.3
    p0 = sph(az0, el0, R0 - 0.6)
    p2 = sph(az1, el1, r_end)
    pm = sph((az0 + az1) / 2 + tw, (el0 + el1) / 2, R0 + puff)
    strands.append(tube('HairLock', bez(p0, pm, p2, m), w, 'hair', bone, n=8, taper=True, flat=0.5, center=HC))


# 前髪：額をおおい、眉のあたりで止まる。太めの束を少しずつ重ねる
for az, el_end, w, tw in ((-50, 4, 4.0, -8), (-33, -2, 4.4, -5), (-16, 5, 4.4, -2), (-2, -5, 4.0, 1),
                          (13, 3, 4.4, 3), (29, -3, 4.4, 5), (46, 5, 4.0, 8)):
    lock(az * 0.5, 64, az, el_end, 3.4, w, r_end=HR * 1.05, tw=tw, bone='hair.F')
# 横の髪：耳の前をとおってほおのあたりへ。外にふくらむ
for s in (1, -1):
    sb = 'hair.R' if s > 0 else 'hair.L'
    lock(s * 58, 45, s * 70, -26, 3.6, 4.0, r_end=HR * 1.06, tw=s * 4, bone=sb)
    lock(s * 78, 42, s * 90, -20, 4.4, 4.4, r_end=HR * 1.2, tw=s * 6, bone=sb)
    lock(s * 100, 40, s * 112, -26, 4.4, 4.6, r_end=HR * 1.26, tw=s * 4, bone=sb)
# 後ろ：えり足でふわっと外にはねる
for az in range(122, 245, 17):
    lock(az, 50, az + 6, -34, 4.6, 4.8, r_end=HR * 1.3, tw=4, bone='hair.B')
for az in range(132, 235, 24):
    lock(az, 12, az - 8, -42, 2.6, 3.6, r_end=HR * 1.34, tw=-3, bone='hair.B')
# てっぺん：ふわふわと外へ流れる束（立ち上がる向きをばらす）
for k in range(10):
    az = k * 36 + 8
    lock(az, 80, az + 20, 40 - (k % 3) * 6, 3.0, 5.2, r_end=R0 + 1.2 + (k % 2) * 0.8, tw=14, bone='hair.T')
# アホ毛（てっぺんから細く 2 本）
top = sph(180, 86, R0)
strands.append(tube('Ahoge', bez(top, (top[0] - 1, top[1] + 4.5, top[2] + 1), (top[0] + 3.5, top[1] + 5.5, top[2] + 3)), 0.9, 'hair', 'hair.A', n=6, taper=True))
strands.append(tube('Ahoge', bez(top, (top[0] - 2.5, top[1] + 3.5, top[2] - 1.5), (top[0] - 5, top[1] + 4.5, top[2] - 4)), 0.7, 'hair', 'hair.A', n=6, taper=True))
for o in strands:
    subsurf(o)

# 見やすいように、カメラと光を置く（ゲームには入らない）
bpy.ops.object.light_add(type='SUN', location=(2, -2, 4)); bpy.context.active_object.data.energy = 3
bpy.ops.object.camera_add(location=(1.6, -2.4, 1.2), rotation=(math.radians(78), 0, math.radians(34)))
scene.camera = bpy.context.active_object
print('レオ v2 ができました')
