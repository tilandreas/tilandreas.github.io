"""Step 2: the pictures, drawn by Blender's Cycles.

    python render.py PICTURE [WIDTH HEIGHT SAMPLES]        PICTURE is ring, binder or footprint

What nature made is pale grey; the part being studied has the accent colour of the site. The background is transparent.
"""
import math, pathlib, sys
import bpy, numpy as np
import fast_simplification
from mathutils import Vector

WORK = pathlib.Path(__file__).resolve().parent / 'work'
CLAY, HOLLOW, ACCENT, PALE_ACCENT, SHELL = '#f0f0ed', '#b5b6b3', '#2f4bff', '#9aa7ff', '#4a62ff'     # ACCENT is --accent in assets/css/site.css


def rgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def shape(name, keep=1):
    d = np.load(WORK / f'{name}.npz')
    v, f = d['v'], d['f'].astype(np.int64)
    return fast_simplification.simplify(v, f, target_reduction=1 - keep) if keep < 1 else (v, f)


def mesh(v, f, mat, colours=None):
    me = bpy.data.meshes.new('m')
    me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', np.asarray(f, np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    if colours is not None:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[colours, np.ones(len(v))].astype(np.float32).ravel())
    me.update(); me.validate(); me.materials.append(mat)
    o = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def matt(colour=None, rough=.55, soft=.12, glow=0):
    """A matt surface; without a colour it takes the colours stored in the mesh."""
    m = bpy.data.materials.new('matt'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    if colour:
        b['Base Color'].default_value = (*rgb(colour), 1)
        b['Emission Color'].default_value = (*rgb(colour), 1); b['Emission Strength'].default_value = glow
    else:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        m.node_tree.links.new(a.outputs['Color'], b['Base Color'])
    b['Roughness'].default_value = rough; b['Specular IOR Level'].default_value = .35
    b['Subsurface Weight'].default_value = soft; b['Subsurface Radius'].default_value = (1, .6, .4); b['Subsurface Scale'].default_value = 6
    return m


def envelope(v, f, strength):
    """A thin shell: clear when seen straight on, tinted towards its outline."""
    m = bpy.data.materials.new('envelope'); m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new; n.clear()
    out, mix, clear, tint, edge, power, times = [n.new('ShaderNode' + k) for k in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'BsdfPrincipled', 'LayerWeight', 'Math', 'Math')]
    tint.inputs['Base Color'].default_value = (*rgb(SHELL), 1); tint.inputs['Roughness'].default_value = .25
    edge.inputs['Blend'].default_value = .5; power.operation, times.operation = 'POWER', 'MULTIPLY'
    power.inputs[1].default_value = 2.4; times.inputs[1].default_value = strength
    link(edge.outputs['Facing'], power.inputs[0]); link(power.outputs[0], times.inputs[0]); link(times.outputs[0], mix.inputs[0])
    link(clear.outputs[0], mix.inputs[1]); link(tint.outputs[0], mix.inputs[2]); link(mix.outputs[0], out.inputs[0])
    mesh(v, f, m).visible_shadow = False


def ribbon(name, colour, move=lambda v, n: (v, n)):
    """A ribbon. PyMOL winds some triangles the wrong way round; they are turned, and its own normals do the shading."""
    d = np.load(WORK / f'{name}.npz')
    v, f, n = d['v'].astype(float), d['f'].astype(np.int64), d['n'].astype(float)
    g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    ok = np.linalg.norm(g, axis=1) > 1e-9; f, g = f[ok], g[ok]
    wrong = (g * n[f].mean(1)).sum(1) < 0; f[wrong] = f[wrong][:, ::-1]
    v, n = move(v, n)
    o = mesh(v, f, matt(colour, .38, .05, .07))
    if len(o.data.vertices) == len(n):
        o.data.normals_split_custom_set_from_vertices((n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).tolist())


def by_height(v):
    """The hollows of the capsid a little darker than its spikes."""
    r = np.interp(np.linalg.norm(v, axis=1), [95, 132], [0, 1])[:, None]
    return rgb(HOLLOW) * (1 - r) + rgb(CLAY) * r


def look(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def light(at, size, power):
    l = bpy.data.lights.new('l', 'AREA'); l.shape, l.size, l.energy = 'DISK', size, power
    o = bpy.data.objects.new('l', l); o.location = at; look(o, (0, 0, 0))


def lights(scale=1):
    k = scale
    light((-520 * k, -620 * k, 900 * k), 620 * k, 5.6e6 * k * k); light((900 * k, -450 * k, 150 * k), 700 * k, 1.2e6 * k * k); light((100 * k, 800 * k, 500 * k), 500 * k, 1.6e6 * k * k)


def camera(at, target=(0, 0, 0), lens=100):
    c = bpy.data.cameras.new('c'); c.clip_start, c.clip_end, c.lens = 1, 1e5, lens
    o = bpy.data.objects.new('c', c); o.location = at; look(o, target); bpy.context.scene.camera = o


def ring():
    v, f = shape('capsid-close', .6); mesh(v, f, matt(), by_height(v))
    ribbon('ring-heavy', ACCENT); ribbon('ring-light', PALE_ACCENT); envelope(*shape('ring-shell', .7), .5)
    lights(.55); camera((-120, -470, 330), (0, 0, 126), 96)


def binder():
    """The hemagglutinin upright, head up, with one of the designed proteins facing us."""
    v, f = shape('hemagglutinin'); c = v.mean(0)
    axes = np.linalg.svd((v - c)[::50], full_matrices=False)[2]
    up = np.stack([axes[1], np.cross(axes[0], axes[1]), axes[0]])
    designed = (shape('designed')[0].mean(0) - c) @ up.T
    if designed[2] > 0: up = np.diag([-1, 1, -1]) @ up                                   # the designed proteins sit on the stem, below the middle
    copies = (shape('designed')[0] - c) @ up.T
    best = min(range(0, 360, 5), key=lambda a: abs(math.degrees(math.atan2(*(spin(a) @ facing(copies))[[0, 1]])) - 164) % 360)
    up = spin(best) @ up
    mesh((v - c) @ up.T, f, matt(CLAY)); ribbon('designed', ACCENT, lambda v, n: ((v - c) @ up.T, n @ up.T))
    v, f = shape('designed-shell'); envelope((v - c) @ up.T, f, .42)
    lights(.6); camera((0, -520, 60), lens=122)


def spin(degrees):
    a = math.radians(degrees)
    return np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])


def facing(v):
    """The middle of the copy that is nearest to the first point: enough to know which way it looks."""
    a = np.arctan2(v[:, 1], v[:, 0]); near = np.abs((a - a[0] + np.pi) % (2 * np.pi) - np.pi) < np.pi / 3
    return v[near].mean(0)


def footprint():
    """The capsid without the antibody. A surface point within about 5 angstrom of an antibody atom has the accent colour."""
    v, f = shape('capsid'); t = np.clip((6.2 - np.load(WORK / 'capsid.npz')['d']) / 1.6, 0, 1)[:, None]
    mesh(v, f, matt(rough=.5, soft=.1), by_height(v) * (1 - t) + rgb(ACCENT) * t)
    lights(); camera((-500, -1350, 760), lens=165)


if __name__ == '__main__':
    name = sys.argv[1]
    w, h, samples = map(int, sys.argv[2:5]) if len(sys.argv) > 4 else {'ring': (2800, 2100, 30), 'binder': (2000, 2500, 32), 'footprint': (2200, 2200, 28)}[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces, s.cycles.diffuse_bounces = 6, 3; s.view_settings.view_transform = 'Standard'
    s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'
    s.render.resolution_x, s.render.resolution_y, s.render.filepath = w, h, str(WORK / f'{name}.png')
    air = bpy.data.worlds.new('air'); s.world = air; air.use_nodes = True
    air.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); air.node_tree.nodes['Background'].inputs[1].default_value = .42
    {'ring': ring, 'binder': binder, 'footprint': footprint}[name]()
    bpy.ops.render.render(write_still=True)
