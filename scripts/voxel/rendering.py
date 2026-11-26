"""Small orthographic renderer for original block-built course illustrations."""
import math
from PIL import Image, ImageDraw, ImageFilter

WIDTH, HEIGHT = 608, 384
SCALE = 1.5
SIDE, RISE, DEPTH = (0.914, 0.406, 0), (0.138, -0.309, -0.941), (0.382, -0.860, 0.339)
PALETTES = {
    'day': ('9ed7e4', 'e1e9d0', 'fff4dd', '354b63', 1),
    'night': ('14203f', '5d698a', 'ffd08b', '1b2247', 0.74),
    'evening': ('df8693', 'ffce9c', 'ffe3ab', '684e81', 0.88),
    'sunrise': ('b4b6d9', 'ffc7a3', 'ffe7c5', '76658b', 0.92),
    'winter': ('9abdd5', 'e8f2fb', 'e6efff', '576487', 0.94),
    'rain': ('6e8a9e', 'c1d0d4', 'd2e7da', '4e586c', 0.87),
}

def rgb(colour):
    colour = colour.lstrip('#')
    return tuple(int(colour[i:i + 2], 16) for i in (0, 2, 4))

def blend(a, b, amount):
    return tuple(round(x + (y - x) * amount) for x, y in zip(a, b))

def hexcolour(colour):
    return ''.join(f'{max(0, min(255, value)):02x}' for value in colour)

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

class Canvas:
    def __init__(self, weather, *, zoom=1, shift=0):
        self.weather = weather
        self.sky, self.horizon, self.sun, self.shadow_tint, self.light = PALETTES[weather]
        self.zoom = 51 * SCALE * zoom
        self.origin = (WIDTH * SCALE * (0.50 + shift), HEIGHT * SCALE * 0.756)
        self.glows = []
        self.shadows = []
        self.faces = []
        self.image = Image.new('RGB', (round(WIDTH * SCALE), round(HEIGHT * SCALE)))
        self.drawer = ImageDraw.Draw(self.image)
        sky, horizon = rgb(self.sky), rgb(self.horizon)
        width, height = self.image.size
        for y in range(height):
            ratio = min(1, y / (height * 0.68))
            self.drawer.line((0, y, width, y), fill=blend(sky, horizon, ratio ** 0.86))

    def project(self, point):
        return (self.origin[0] + self.zoom * dot(point, SIDE),
                self.origin[1] + self.zoom * dot(point, RISE))

    def backdrop(self, kind, rng):
        w, h = self.image.size
        if kind == 'inside':
            return
        night = self.weather == 'night'
        sunx, suny = w * rng.uniform(0.68, 0.8), h * rng.uniform(0.14, 0.25)
        glow = Image.new('RGBA', self.image.size)
        tint = ImageDraw.Draw(glow)
        scale = 0.065 * h
        for size, opacity in [(3.4, 10), (2.6, 16), (1.8, 25), (1.45, 42)]:
            s = scale * size
            tint.rectangle((sunx-s, suny-s, sunx+s, suny+s), fill=(*rgb(self.sun), opacity))
        self.image = Image.alpha_composite(self.image.convert('RGBA'), glow.filter(ImageFilter.GaussianBlur(18 * SCALE))).convert('RGB')
        self.drawer = ImageDraw.Draw(self.image)
        self.drawer.rectangle((sunx - scale, suny - scale, sunx + scale, suny + scale), fill=rgb(self.sun))
        if night:
            for _ in range(37):
                x, y = rng.uniform(0, w), rng.uniform(0, h * .64)
                if abs(x-sunx)<scale*1.5 and abs(y-suny)<scale*1.5:
                    continue
                size = rng.choice([1, 1, 2, 3]) * SCALE
                self.drawer.rectangle((x,y,x+size,y+size), fill=blend(rgb(self.sky), (235,230,216), rng.uniform(.3,.82)))
        else:
            for _ in range(6):
                x, y = rng.uniform(-30, w * 1.02), rng.uniform(0, h*.49)
                length = rng.uniform(w*.04,w*.19)
                tone=blend(rgb(self.sky), (255,248,224), rng.uniform(.30,.69))
                self.drawer.rectangle((x,y,x+length,y+h*.021),fill=tone)
                self.drawer.rectangle((x+length*.22,y-h*.018,x+length*.8,y+h*.021),fill=tone)
        for layer in range(2):
            columns = 24 if kind == 'city' else 19
            for i in range(columns):
                x = i * w / columns
                width = w / columns + 2
                tall = (0.13 if kind in {'city','hills'} else 0.075) * h
                top = h * (0.57 + .1 * layer) - rng.uniform(0.22,1) * tall
                tint = blend(rgb(self.horizon), rgb(self.shadow_tint), (.3 if night else .2) + layer*.16)
                self.drawer.rectangle((x,top,x+width,h),fill=tint)

    def face_colour(self, colour, normal, emissive=False):
        color = rgb(colour)
        if emissive:
            return color
        K = max(0, dot(normal, (.18, -.34, .85)))
        ratio = (0.68 + K * .36) * self.light
        shaded = tuple(round(v * ratio) for v in color)
        shaded = blend(shaded, rgb(self.sun), .065 + K * .09)
        return blend(shaded, rgb(self.shadow_tint), max(0, .05 - K*.08))

    def box(self, x, y, z, w, d, h, colour, *, rotate=0, tilt=0, emissive=False, shade=False):
        if min(w, d, h) <= 0:
            return
        c, s = math.cos(rotate), math.sin(rotate)
        ct, st = math.cos(tilt), math.sin(tilt)
        def orient(vec):
            a,b,e=vec
            b,e=ct*b-st*e,st*b+ct*e
            return (c*a-s*b,s*a+c*b,e)
        points = []
        for a,b,e in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
            i,j,k=orient((a*w/2,b*d/2,e*h/2))
            points.append((x+i,y+j,z+k+h/2))
        for face, raw_normal in [((4,5,6,7),(0,0,1)),((0,1,5,4),(0,-1,0)),((1,2,6,5),(1,0,0)),
                                 ((3,2,6,7),(0,1,0)),((0,3,7,4),(-1,0,0)),((0,1,2,3),(0,0,-1))]:
            normal = orient(raw_normal)
            if dot(normal, DEPTH) <= 0.0001:
                continue
            shape = [points[i] for i in face]
            centre = tuple(sum(coords)/4 for coords in zip(*shape))
            depth = dot(centre, DEPTH)
            # Layer tops near shared edges after coplanar sides.
            self.faces.append((depth, [self.project(p) for p in shape], self.face_colour(colour,normal,emissive)))
        if shade:
            self.shadow(x, y, w, d, h)

    def glow(self, x, y, z, radius):
        self.glows.append((*self.project((x,y,z)),radius * SCALE))

    def shadow(self, x,y,w,d,h=.6):
        self.shadows.append([self.project((x + xx,y+ yy,0)) for xx, yy in
          [(-w*.59,-d*.66),(w*.65,-d*.66),(w*.65+h*.17,d*.55+h*.08),(-w*.59+h*.17,d*.55+h*.08)]])

    def ground(self, near, far, rng, *, room=False):
        pale, dark = rgb(near), rgb(far)
        step=1 if room else 1.15
        for y in range(12 if room else 8,-11,-1):
            for x in range(-12,12):
                shade = rng.uniform(.05,.23) + (.14 if not room and (x+y)%4==0 else 0)
                item = blend(pale,dark,shade)
                if self.weather == 'winter' and not room and rng.random() < .66:
                    item=blend(item, (230,239,242),.64)
                if self.weather == 'night':
                    item=blend(item,rgb(self.shadow_tint),.36)
                self.drawer.polygon([self.project((xx*step, yy*step, 0)) for xx, yy in [(x,y),(x+1,y),(x+1,y+1),(x,y+1)]],
                                    fill=item, outline=blend(item,dark,.04))
                if rng.random() < .22:
                    x0,y0=x+rng.uniform(.06,.52),y+rng.uniform(.12,.61)
                    self.drawer.polygon([self.project((xx*step,yy*step,0)) for xx,yy in
                       [(x0,y0),(x0+.09,y0),(x0+.09,y0+.22),(x0,y0+.22)]],fill=blend(item,dark,.3))

    def render(self, rng):
        if self.shadows:
            layer = Image.new('L', self.image.size)
            painter = ImageDraw.Draw(layer)
            for points in self.shadows:
                painter.polygon(points, fill=96)
            layer = layer.filter(ImageFilter.GaussianBlur(3.2 * SCALE))
            self.image.paste(rgb(self.shadow_tint), mask=layer)
        self.drawer=ImageDraw.Draw(self.image)
        for _, shape, colour in sorted(self.faces, key=lambda f: f[0]):
            self.drawer.polygon(shape, fill=colour)
        if self.glows:
            glow=Image.new('RGBA', self.image.size)
            masks=ImageDraw.Draw(glow)
            for x,y,radius in self.glows:
                masks.rectangle((x-radius,y-radius,x+radius,y+radius),fill=(255,194,108,120))
            self.image=Image.alpha_composite(self.image.convert('RGBA'),glow.filter(ImageFilter.GaussianBlur(16*SCALE))).convert('RGB')
            self.drawer=ImageDraw.Draw(self.image)
        if self.weather in {'winter','rain'}:
            w,h=self.image.size
            mix=Image.new('RGBA', self.image.size)
            drawer=ImageDraw.Draw(mix)
            for _ in range(76):
                x,y=rng.randrange(w),rng.randrange(h)
                if self.weather=='winter' and rng.random()<.7:
                    d=rng.choice([1,2,3,4])*SCALE
                    drawer.rectangle((x,y,x+d,y+d),fill=(255,255,248,rng.randrange(90,219)))
                elif self.weather=='rain':
                    run=rng.randint(11,26)*SCALE
                    drawer.line((x,y,x-run*.39,y+run),fill=(222,247,255,rng.randrange(35,106)),width=1)
            self.image=Image.alpha_composite(self.image.convert('RGBA'),mix).convert('RGB')
        return self.image.resize((WIDTH,HEIGHT),Image.Resampling.LANCZOS)
