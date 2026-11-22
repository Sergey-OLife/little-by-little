"""Rounded models, shaded materials and cinematic framing for the course scenes."""
from functools import lru_cache
import math

import moderngl
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from props import draw as sculpt_prop

WIDTH, HEIGHT = 608, 384
PALETTES = {
    'day': ('89bacc', 'ffdec0', 'fff0db', '585d86', 1.0),
    'night': ('1c2a52', '727a9e', 'ffd094', '3e4c87', .81),
    'evening': ('b46d98', 'ffc79c', 'ffe0ac', '785181', .96),
    'sunrise': ('8ba5d4', 'ffd0a2', 'ffe4bc', '686791', .98),
    'winter': ('91adca', 'ebf4fd', 'fff2e4', '647ba1', .94),
    'rain': ('65869f', 'c7dedb', 'f4e2cd', '546785', .86),
}


@lru_cache(maxsize=768)
def colour(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i+2], 16) / 255 for i in (0, 2, 4))


VERTEX = '''
#version 330
in vec3 vertex;
in vec3 centre;
in vec3 half_size;
in vec3 turn;
in vec3 pigment;
in vec2 finish;
uniform mat3 view;
uniform vec2 viewport;
uniform vec3 target;
uniform bool box_mesh;
out vec3 n;
out vec3 world;
out vec3 base;
out float luminous;
out float flat_surface;

void main() {
    vec3 normal = normalize(vertex / half_size);
    vec3 local = vertex * half_size;
    if (box_mesh) {
        vec3 core = clamp(vertex, -.70, .70);
        normal = normalize(vertex - core);
        local = core / .70 * (half_size - turn.z) + normal * turn.z;
    }
    float ca = cos(turn.x), sa = sin(turn.x);
    float cb = cos(turn.y), sb = sin(turn.y);
    mat3 tilt = mat3(1,0,0, 0,cb,sb, 0,-sb,cb);
    mat3 rotation = mat3(ca,sa,0, -sa,ca,0, 0,0,1) * tilt;
    world = rotation * local + centre;
    n = rotation * normal;
    base = pigment;
    luminous = finish.x;
    flat_surface = finish.y;
    vec3 p = view * (world - target);
    float perspective = 1.0 + p.z * .020;
    gl_Position = vec4(p.x / viewport.x, p.y / viewport.y, p.z * .044, perspective);
}
'''

FRAGMENT = '''
#version 330
in vec3 n;
in vec3 world;
in vec3 base;
in float luminous;
in float flat_surface;
uniform vec3 warm;
uniform vec3 cool;
uniform vec3 haze;
uniform vec3 light_dir;
uniform vec3 lens;
uniform float exposed;
uniform vec4 contacts[24];
uniform int contact_count;
out vec4 pixel;

float noise(vec3 p) {
    return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

void main() {
    vec3 normal = normalize(n);
    float hemi = .5 + .5 * normal.z;
    float diffuse = max(0.0, dot(normal, light_dir));
    float accent = pow(max(0.0, dot(normal, normalize(vec3(.6,.9,.5)))), 2.0);
    float gloss = pow(max(0.0, dot(normal, normalize(light_dir + lens))), 23.0);
    float edge = pow(1.0 - max(0.0, dot(normal,lens)), 3.0);
    float fabric = (noise(world * 75.0) - .5) * .037;
    vec3 shaded = base * (.60 + .17 * hemi + .26 * diffuse + fabric)
        + base * cool * .19 * (1.0 - diffuse)
        + warm * (.072 * diffuse + .115 * gloss + .023 * edge)
        + cool * .072 * accent;
    if (flat_surface > .5) {
        float shadow = 0.0;
        for (int i = 0; i < contact_count; ++i) {
            vec4 contact = contacts[i];
            vec2 d = (world.xy - contact.xy) / contact.zw;
            shadow = max(shadow, exp(-dot(d, d) * 1.8));
        }
        shaded *= (.98 + .020 * sin(world.y * 18.0 + sin(world.x * 2.5))) * (1.0 - .35 * shadow);
    }
    shaded = mix(shaded, base + warm * .09, luminous);
    float air = smoothstep(1.8, 11.5, world.y) * .49;
    pixel = vec4(mix(shaded * exposed, haze, air), 1.0);
}
'''


def sphere_mesh():
    rings, sides = 14, 22
    points = []
    for i in range(rings + 1):
        theta = i * math.pi / rings
        for j in range(sides):
            phi = j * math.tau / sides
            points.append((math.sin(theta) * math.cos(phi), math.sin(theta) * math.sin(phi), math.cos(theta)))
    faces = []
    for i in range(rings):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.extend([a, b, a + sides, a + sides, b, b + sides])
    return points, faces


def box_mesh():
    # Two inset rings allow a bevel while retaining a sizeable planar face.
    steps = (-1, -.91, -.7, .7, .91, 1)
    points, triangles = [], []
    for axis in range(3):
        for face in (-1, 1):
            start = len(points)
            for u in steps:
                for v in steps:
                    point = [0, 0, 0]
                    point[axis] = face
                    point[(axis + 1) % 3] = u
                    point[(axis + 2) % 3] = v
                    points.append(point)
            span = len(steps)
            for i in range(span - 1):
                for j in range(span - 1):
                    a = start + i * span + j
                    triangles.extend([a, a + 1, a + span, a + 1, a + span + 1, a + span])
    return points, triangles


class Graphics:
    def __init__(self):
        self.context = moderngl.create_standalone_context(backend='egl')
        self.context.enable(moderngl.DEPTH_TEST)
        self.program = self.context.program(vertex_shader=VERTEX, fragment_shader=FRAGMENT)
        self.screen = self.context.simple_framebuffer((WIDTH, HEIGHT), components=4)
        self.shapes = {}
        for name, mesh in [('box', box_mesh()), ('sphere', sphere_mesh())]:
            vertex, index = mesh
            geometry = self.context.buffer(np.asarray(vertex, dtype='f4').tobytes())
            index = self.context.buffer(np.asarray(index, dtype='i4').tobytes())
            instance = self.context.buffer(reserve=56 * 2048, dynamic=True)
            array = self.context.vertex_array(self.program, [
                (geometry, '3f', 'vertex'),
                (instance, '3f 3f 3f 3f 2f /i', 'centre', 'half_size', 'turn', 'pigment', 'finish'),
            ], index)
            self.shapes[name] = instance, array

    def render(self, stage):
        self.screen.use()
        self.screen.clear(0, 0, 0, 0, depth=1)
        program = self.program
        program['view'].write(stage.view.T.copy().tobytes())
        program['target'].value = stage.target
        program['viewport'].value = stage.viewport
        program['light_dir'].value = stage.light_dir
        program['lens'].value = tuple(-stage.view[2])
        program['warm'].value = stage.warm
        program['cool'].value = stage.cool
        program['haze'].value = stage.haze
        program['exposed'].value = stage.exposed
        contacts = np.zeros((24,4), dtype='f4')
        for index, (x, y, w, d, h) in enumerate(stage.shadows[:24]):
            contacts[index] = (x+.11*h,y+.16*h,w*.78,d*.79+.18*h)
        program['contacts'].write(contacts.tobytes())
        program['contact_count'].value = min(24, len(stage.shadows))
        for name, instances in stage.models.items():
            if not instances:
                continue
            instance, array = self.shapes[name]
            packed = np.asarray(instances, dtype='f4').tobytes()
            if instance.size < len(packed):
                instance.orphan(len(packed))
            instance.write(packed)
            program['box_mesh'].value = name == 'box'
            array.render(instances=len(instances))
        rgba = self.screen.read(components=4, alignment=1)
        return Image.frombytes('RGBA', (WIDTH, HEIGHT), rgba).transpose(Image.Transpose.FLIP_TOP_BOTTOM)


@lru_cache(maxsize=1)
def graphics():
    return Graphics()


class Canvas:
    def __init__(self, weather, rng, *, close=False, compact=False, wide=False):
        self.weather = weather
        self.models = {'box': [], 'sphere': []}
        self.glows = []
        self.shadows = []
        self.sky, self.horizon, sun, tint, self.exposed = PALETTES[weather]
        self.warm, self.cool, self.haze = colour(sun), colour(tint), colour(self.horizon)
        self.light_dir = (rng.choice([-.59,.52]), -.54, .60)
        angle = rng.uniform(-.38,.38)
        pitch = rng.uniform(.10,.29)
        sine, cosine = math.sin(angle), math.cos(angle)
        self.view = np.array([
            (cosine, sine, 0),
            (-sine * math.sin(pitch), cosine * math.sin(pitch), math.cos(pitch)),
            (-sine * math.cos(pitch), cosine * math.cos(pitch), -math.sin(pitch)),
        ], dtype='f4')
        if wide:
            span = rng.uniform(4.0, 4.45)
            z = 1.60
        elif close or compact:
            span = rng.uniform(2.68, 3.10)
            z = 1.76
        else:
            span = rng.uniform(3.24, 3.80)
            z = 1.61
        self.viewport = (span, span * HEIGHT / WIDTH)
        self.target = (rng.uniform(-.22, .22), -.30, z)
        self.landscape = 'inside'

    def add(self, shape, position, size, material, rotate, tilt, bevel, emissive=False, floor=False):
        half = tuple(d / 2 for d in size)
        if min(half) <= 0:
            return
        self.models[shape].append((*position, *half, rotate, tilt, bevel, *colour(material), float(emissive), float(floor)))

    def box(self, x, y, z, w, d, h, colour, *, rotate=0, tilt=0, emissive=False, shade=False):
        bevel = min(.12, min(w,d,h) * .23)
        self.add('box', (x,y,z+h/2), (w,d,h), colour, rotate, tilt, bevel, emissive)
        if shade:
            self.shadow(x,y,w,d)

    def oval(self, x, y, z, w, d, h, material, *, rotate=0, tilt=0):
        self.add('sphere', (x,y,z), (w,d,h), material, rotate, tilt, 0)

    def rod(self, start, end, width, depth, paint):
        # The meshes are elongated along z. Convert the axis to the rotations used above.
        diff = tuple(b-a for a,b in zip(start,end))
        length = math.sqrt(sum(a*a for a in diff))
        rotate = math.atan2(diff[0], -diff[1])
        tilt = math.atan2(math.hypot(*diff[:2]), diff[2])
        self.oval(*(tuple((a+b)/2 for a,b in zip(start,end))), width, depth, length + width * .68,
                  paint, rotate=rotate, tilt=tilt)

    def project(self, x, y, z):
        model = self.view @ (np.asarray((x,y,z)) - self.target)
        distance = 1 + model[2]*.020
        return (WIDTH*.5*(1 + model[0]/self.viewport[0]/distance),
                HEIGHT*.5*(1 - model[1]/self.viewport[1]/distance))

    def backdrop(self, kind, rng):
        self.landscape = kind

    def sculpt_prop(self, name, x, y, z, scale, accent, detail, turn):
        return sculpt_prop(self,name,x,y,z,scale,accent,detail,turn)

    def ground(self, near, far, rng, *, room=False):
        if self.weather == 'winter' and not room:
            near = 'c0d0db'
        self.add('box', (0, 0, -.14), (68, 64, .27), near, 0, 0, .025, floor=True)

    def glow(self, x, y, z, radius):
        self.glows.append((*self.project(x,y,z), radius))

    def shadow(self, x, y, w, d, h=.6):
        self.shadows.append((x, y, w, d, h))

    def render(self, rng):
        sky, horizon = [tuple(round(v*255) for v in colour(c)) for c in (self.sky,self.horizon)]
        image = Image.new('RGBA', (WIDTH,HEIGHT), 'white')
        draw = ImageDraw.Draw(image)
        for iy in range(HEIGHT):
            mix = min(1, iy / (HEIGHT*.82)) ** .83
            draw.line((0,iy,WIDTH,iy), fill=tuple(round(a+mix*(b-a)) for a,b in zip(sky,horizon)))
        if self.landscape != 'inside':
            x = rng.randint(370,535)
            draw.ellipse((x-23,39,x+23,85), fill=horizon)
            for index in range(14):
                x = index * 46 - 30
                rise = rng.randrange(18,75)
                tone = tuple(round(a*.53+b*.47) for a,b in zip(sky,horizon))
                if self.landscape == 'city':
                    draw.rounded_rectangle((x,220-rise,x+32,HEIGHT), radius=4, fill=tone)
                else:
                    draw.ellipse((x-50,197-rise,x+110,HEIGHT), fill=tone)
            image = image.filter(ImageFilter.GaussianBlur(3))
        image.alpha_composite(graphics().render(self))
        effects = Image.new('RGBA', image.size)
        painter = ImageDraw.Draw(effects)
        for x,y,radius in self.glows:
            painter.ellipse((x-radius,y-radius,x+radius,y+radius), fill=(255,194,121,82))
        image.alpha_composite(effects.filter(ImageFilter.GaussianBlur(12)))
        if self.weather in {'rain','winter'}:
            effects = Image.new('RGBA', image.size)
            painter = ImageDraw.Draw(effects)
            for _ in range(46):
                x,y = rng.randrange(WIDTH),rng.randrange(HEIGHT)
                opacity = rng.randrange(36,123)
                if self.weather == 'winter':
                    r = rng.uniform(.4,1.7)
                    painter.ellipse((x-r,y-r,x+r,y+r), fill=(243,249,255,opacity))
                else:
                    painter.line((x,y,x-5,y+15), fill=(216,244,252,opacity//2))
            image.alpha_composite(effects)
        return image.convert('RGB')
