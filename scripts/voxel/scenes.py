"""Build indoor scenes, outdoor settings and sentence-specific arrangements."""
import math
import re
from people import person
import home_assets
import work_assets
import world_assets

ROOMS = {
 'home': ('ceb097','a98877','dec5a7','69948d','a95059'),
 'kitchen': ('c2bbb3','879b96','e0dbca','558d94','b98467'),
 'bedroom': ('ad93a7','8b778b','d3b5ac','8c8aa6','b57376'),
 'shop': ('bdac9a','93847e','e6d1ad','5b8b81','be7163'),
 'cafe': ('caa486','94796c','edca9b','57857e','bb674b'),
 'school': ('cbb491','aa907c','e5d0a7','619593','d48e61'),
 'office': ('b3b9b2','8b9d9c','cedbd0','5d8999','a78d6e'),
 'hospital': ('afcacb','8ba7b2','e1f0e6','65a5ab','f3ddc4'),
 'workshop': ('b39a91','907565','d4b399','799494','ae794e'),
 'community': ('c2ab8d','a98a72','eacba7','71918a','be8064'),
 'stage': ('937f9b','6c5269','bf99a5','a15d77','d68c68'),
 'library': ('b9a084','a2826d','dccca1','78938a','b4805c'),
 'meeting': ('aeb4af','809798','cfdbd4','5e8494','a78162'),
 'court': ('bda293','967971','e4c8a9','807d96','a57c67'),
 'hotel': ('bda4ad','9a8192','e2c6b8','788ca4','bf797e'),
}
OUTDOORS = {
 'street': ('9c9997','787f87','city'),
 'station': ('ac9d92','7e7985','city'),
 'park': ('91ac75','5a926e','hills'),
 'river': ('84aa83','5e9f86','hills'),
 'sports': ('93ae71','66936d','hills'),
 'farm': ('acaa70','798255','hills'),
 'city': ('a3a4a1','7d8e8c','city'),
 'coast': ('d5c096','a29d7e','sea'),
 'mountain': ('99a18b','777c7c','hills'),
 'airport': ('a9aba3','829193','city'),
}
COLOURS = {
 'red':'d65e56','blue':'5e9bd8','yellow':'ffc351','pink':'de8eb3','green':'6fab72',
 'orange':'ef9d57','white':'eee6d2','black':'3b3547','brown':'a57358','purple':'9270b2','grey':'7c909c','gray':'7c909c'
}
PAINT = ['799aae','c88753','5eaca0','a87395','e3ba68','bf725b','7c8fa8','7e9d70']
FOOD = {'bread','milk','cake','food','apple','cup','glass'}
SMALL = FOOD | {'keys','phone','letter','book','notebook','paper','clock','ticket','map','money','first_aid','medicine','headphones','camera','microphone','gear','scales','tools','robot','hardhat','present','calendar','shield','flag','clipboard','question','heart','stop','arrows','picture','laptop','microscope','lungs','ballot','gavel'}
BIG = {'train','bus','car','plane','truck','boat','trolley','shop','school','house','hospital','factory','bridge','river','rails','hill','streetlight','traffic','fence','hotel','bank','pool','stairs','piano'}

def words_of(text):
    return re.findall(r"[a-z]+(?:['’][a-z]+)*", text.lower())

def colour_near(text, default):
    return next((COLOURS[word] for word in words_of(text) if word in COLOURS), default)

def prop(canvas, name, x, y, z, scale, accent, *, detail=None, turn=0):
    sculpt = getattr(canvas, 'sculpt_prop', None)
    if sculpt and sculpt(name, x, y, z, scale, accent, detail, turn):
        return
    cos, sin=math.cos(turn), math.sin(turn)
    def box(px,py,pz,w,d,h,colour):
        dx,dy=px*cos-py*sin,px*sin+py*cos
        canvas.box(x+dx*scale,y+dy*scale,z+pz*scale,w*scale,d*scale,h*scale,colour,rotate=turn)
    if name=='money' and detail=='card':
        box(.18,.09,0,.92,.98,.21,'354754')
        box(.18,.11,.20,.89,.91,.15,'516b75')
        box(.18,.33,.345,.72,.37,.035,'86aeb4')
        for yy in [-.12,-.30]:
            for xx in [-.02,.19,.39]:
                box(xx,yy,.351,.116,.118,.033,'d0e2ce')
        box(.39,-.30,.389,.11,.118,.033,'78bf95')
        box(-.44,-.25,.035,.70,.50,.052,'dd795b')
        box(-.54,-.29,.089,.16,.15,.021,'f6d59b')
        box(-.36,-.12,.084,.42,.08,.022,'f5a287')
    elif name=='food' and detail in {'chicken','fish','breakfast','sandwich','pizza'}:
        box(0,0,0,1.54,1.32,.078,'e6dbba')
        box(0,0,.078,1.35,1.16,.048,'e5d5b0')
        if detail=='chicken':
            box(-.32,0,.126,.77,.76,.21,'bb744a')
            box(-.19,.05,.32,.51,.52,.12,'df9b58')
            box(.18,-.10,.137,.52,.19,.13,'e7c999')
            for i in range(5):
                box(.31+(i%2)*.11,-.41+i*.16,.131,.16,.17,.13,'f3dfae')
        elif detail=='fish':
            box(0,0,.127,.94,.43,.21,'8ea7a3')
            box(-.49,.06,.124,.24,.64,.19,'7eaaa8')
            box(.33,0,.315,.09,.08,.04,'394d54')
        elif detail=='breakfast':
            box(-.25,0,.127,.73,.70,.08,'f2e3b8')
            box(-.28,.05,.206,.34,.30,.065,'f3b84f')
            box(.39,-.08,.12,.27,.63,.14,'bc744d')
        elif detail=='sandwich':
            box(0,0,.12,1.02,.68,.14,'d3955d')
            box(0,0,.263,1.04,.69,.08,'81a467')
            box(0,0,.34,1.05,.66,.14,'e2aa6f')
        else:
            for i,w in enumerate([1.16,.96,.74,.53]):
                box(0,-.20+i*.19,.12,w,.23,.16,'d58d54')
            for ii in range(4):
                box(-.35+ii*.172,-.16+(ii%2)*.23,.281,.13,.13,.07,'be5a49')
    elif name=='clock' and detail:
        for px,pz,w,h,colour in [
          (0,0,1.30,1.30,'624d56'),(0,.115,1.08,1.06,'ffdd9b'),(0,.62,.10,.10,'9a634b'),
          (0,1.023,.07,.082,'a67162'),(0,.223,.07,.082,'a67162'),(-.406,.631,.07,.08,'a67162'),
          (.406,.631,.07,.08,'a67162')]:
            box(px,-.053 if colour!='624d56' else 0,pz,w,.91 if colour=='624d56' else .86,h,colour)
        box(0,-.573,.645,.070,.07,.38,'674254')
        if detail in {'midnight','noon'}:
            box(.00,-.606,.64,.077,.073,.245,'813b4c')
        elif detail=='late':
            box(-.147,-.536,.555,.305,.073,.081,'813b4c')
        else:
            box(.14,-.536,.64,.30,.073,.081,'813b4c')
    elif name in {'bank','hotel'}:
        box(0,0,0,3.8,1.10,2.98,'ab8571')
        box(0,-.07,2.94,4.10,1.30,.28,'e0bc96')
        box(0,-.59,.02,1.17,.13,2.23,'34536a')
        for side in (-1,1):
            box(side*1.11,-.562,1.11,.73,.15,1.12,'80a4ad')
            box(side*.705,-.63,.15,.22,.32,2.54,'dabb96')
            box(side*.092,-.70,.85,.035,.048,.18,'dfb171')
        box(0,-.68,2.48,1.83,.275,.30,'577d89' if name=='bank' else 'a95f4f')
        if name=='bank':
            for dx,size in [(-.39,.24),(-.15,.38),(.08,.46),(.34,.29)]:
                box(dx,-.842,2.53,.084,.032,size*.43,'eed5a1')
        else:
            for side in (-1,1):
                box(side*1.31,-.91,.38,.31,.30,.35,'8e5944')
                box(side*1.31,-.91,.35,.35,.34,.069,'c2a166')
    elif name=='stairs':
        for step in range(8):
            box(0,step*.277,0,2.06,.39,.17+step*.206,'a77661')
            box(0,step*.277,.17+step*.206,2.13,.44,.067,'e1b48a')
            if step%2 == 0:
                for side in (-1,1):
                    box(side*.93,step*.277,.23+step*.206,.08,.083,.73,'714c47')
    elif name=='piano':
        box(0,.15,.39,1.96,.64,1.25,'6c4e46')
        box(0,-.26,.86,2.00,.37,.10,'49343a')
        for key in range(19):
            k=(key-9)*.093
            box(k,-.32,.963,.087,.25,.038,'eadcc0')
            if key%7 in {0,1,3,4,5}:
                box(k+.043,-.249,1.002,.047,.152,.051,'342d39')
        for side in (-1,1):
            box(side*.85,-.31,.03,.113,.135,.84,'584039')
    elif name=='pool':
        box(0,.64,0,6.9,2.4,.11,'5b97b0')
        box(0,.62,.102,6.64,2.17,.028,'6fc6d4')
        for k in range(12):
            box((k%4-1.5)*1.43+(.4 if k%2==0 else -.2),(k//4)*.58,.131,.516+(k%3)*.302,.035,.008,'a9dbdd')
        for y_edge in (-.54,1.85):
            box(0,y_edge,.023,7.33,.28,.178,'dec393')
        for side in (-1,1):
            box(side*3.53,.65,.023,.26,2.34,.178,'dec393')
    elif name == 'keys' and detail == 'inside':
        box(-.13,-.08,.08,.35,.27,.084,'e7b558')
        box(.17,-.12,.08,.47,.12,.061,'e7b558')
        box(.29,-.18,.08,.12,.14,.06,'d48f53')
    elif not any(module.draw(box, name, accent) for module in (home_assets,work_assets,world_assets)):
        raise ValueError(f'Unknown prop {name}')
    if z<.06:
        canvas.shadow(x,y,1.1*scale,1.0*scale,1.2*scale)

def blockwindow(canvas, x, y, z, width, height, weather):
    box=canvas.box
    frame='a16f59'
    glass='7ca6b7'
    if weather in {'night','evening','sunrise'}: glass={'night':'31486c','evening':'d5988a','sunrise':'ba9aab'}[weather]
    box(x,y,z,width,.14,height,frame)
    box(x,y-.082,z+.105,width-.20,.092,height-.22,glass)
    box(x+.10,y-.135,z+.25,width*.54,.02,.095,'b1c8c8')
    box(x-.26,y-.133,z+height*.61,width*.37,.023,.050,'a8c3c7')
    box(x,y-.148,z+.07,.075,.10,height-.17,frame)
    box(x,y-.163,z+height*.42,width*.96,.13,.073,frame)
    box(x,y-.188,z-.08,width+.23,.33,.105,'d4a480')
    if weather in {'night','evening','sunrise'}:
        box(x+width*.31,y-.149,z+height*.68,.18,.02,.18,'e8b582',emissive=True)

def inside(canvas, location, rng, motif):
    floor, dark, wall, decor, wood = ROOMS[location]
    b=canvas.box
    canvas.ground(floor, dark, rng, room=True)
    b(0,5.73,-.05,21,.55,5.71,wall)
    b(0,5.42,-.03,21,.092,.30,dark)
    b(0,5.398,.74,21,.08,.075,decor)
    b(0,5.438,.42,21,.076,.33,decor)
    for row in range(4):
        for i in range(15):
            x=(i-7)*1.38+(row%2)*.64
            brick=rng.choice([wall,wall,wood,decor])
            mixed=''.join(f'{round(int(wall[j:j+2],16)*.87 + int(brick[j:j+2],16)*.13):02x}' for j in (0,2,4))
            b(x,5.421,1.09+row*.59,1.29,.025,.55,mixed)
    if location in {'home','hotel','community','bedroom','cafe'}:
        prop(canvas,'picture',-1.49,4.87,1.87,.71,decor)
        prop(canvas,'picture',.85,4.97,1.51,.55,wood)
    for x in (-9,-5,0,5,9):
        b(x,5.356,.34,.104,.12,.48,wood)
    if location not in {'stage','court','workshop'}:
        blockwindow(canvas,-3.93,5.11,1.23,2.33,1.76,canvas.weather)
        if rng.random()>.4:
            blockwindow(canvas,3.9,5.10,1.24,1.58,1.37,canvas.weather)
    if location == 'kitchen':
        b(-1.29,4.58,0,2.88,.92,1.19,'76a4a3')
        b(-1.29,4.55,1.18,3.08,1.01,.15,'c6ba9e')
        for k in range(5):
            b(-2.41+k*.55,4.09,.55,.21,.045,.054,wood)
        prop(canvas,'fridge',2.43,4.54,0,.94,decor)
    if location in {'shop','cafe','kitchen','library','workshop'}:
        for x in (-4.94,3.52,5.84):
            b(x,4.88,.02,2.05,.7,1.17,wood)
            b(x,4.85,1.184,2.17,.81,.092,'b99276')
            b(x,4.52,.240,1.82,.055,.082,dark)
        display={'shop':['box','bread','apple'],'cafe':['cup','cup','cake'],'kitchen':['cup','bread','milk'],
                 'library':['book','stack','book'],'workshop':['toolbox','gear','tools']}[location]
        for n,name in enumerate(display):
            prop(canvas,name,-5.53+n*.57,4.74,1.267,.40,decor)
        if location in {'shop','library','kitchen','workshop'}:
            for z in (1.56,2.19):
                b(4.57,5.20,z,3.2,.43,.10,dark)
                for i in range(7):
                    w=rng.uniform(.12,.25)
                    p=rng.uniform(.20,.43)
                    b(3.17+i*.40,5.11,z+.11,w,.31,p,rng.choice(PAINT))
    elif location in {'school','meeting','office','court','hospital'}:
        if location not in {'hospital','court'}:
            b(2.42,5.386,1.30,2.68,.14,1.64,wood)
            b(2.42,5.282,1.42,2.46,.09,1.39,'506d71' if location=='school' else 'd6dfca')
            colour='e2dbc2' if location=='school' else '819c93'
            for k in range(6):
                b(1.36+k*.344,5.214,1.60,.27,.02,.045+rng.random()*.008,colour)
                if k<4:
                    b(1.36+k*.344,5.213,1.89,.148,.02,.040,colour)
        else:
            b(3.64,4.7,.03,2.7,.84,1.14,decor)
            b(3.64,4.63,1.17,2.91,.95,.10,'daae87' if location=='court' else 'e2dbc3')
            if location=='hospital':
                prop(canvas,'first_aid',3.8,4.68,1.28,.58,'d96467')
            else:
                prop(canvas,'scales',3.8,4.62,1.28,.53,'d2a876')
    elif location == 'stage':
        for i in range(21):
            b(-9+i*.87,5.03,.04,.89,.29+(i%3)*.07,4.58, ['995772','a4637c','a26984'][i%3])
        b(0,4.85,4.59,20,.59,.36,'b16679')
        for x in [-4.6,4.6]:
            b(x,4.82,1.03,.48,.4,.80,'36394e')
    elif location == 'bedroom':
        prop(canvas,'bed',3.75,4.35,0,.77,decor)
        prop(canvas,'lamp',-2.65,4.22,0,1.2,'e5b47c')
    else:
        prop(canvas,'flower',4.43,3.72,0,.65,decor)
        if 'sofa' not in motif:
            prop(canvas,'sofa',-3.88,4.15,0,.61,decor)
    # Rug, tile accent, or runner in the distance.
    if location in {'home','bedroom','community','hotel','court'}:
        b(-.33,2.36,.008,4.8,1.57,.015,decor)
        b(-.33,1.71,.025,4.57,.09,.014,'e7be93')
        b(-.33,3,.025,4.57,.09,.014,'e7be93')

def tracks(canvas, x, y, length, spacing=1.25):
    b=canvas.box
    for i in range(20):
        xx=x-length/2+(i+.5)*length/20
        b(xx,y,.019,.18,spacing+.69,.086,'8b6456')
    for yy in [y-spacing/2,y+spacing/2]:
        b(x,yy,.108,length,.132,.084,'a6b0b5')

def wall_lamp(canvas, x, y, height=3.55):
    b=canvas.box
    b(x,y,0,.14,.17,height,'4f5669')
    b(x+.24,y,height-.06,.62,.164,.16,'677083')
    b(x+.53,y,height-.135,.33,.28,.14,'f4c58a',emissive=canvas.weather=='night')
    if canvas.weather=='night':
        canvas.glow(x+.53,y,height-.10,11)
    b(x,y,0,.37,.42,.12,'777987')

def outside(canvas, loc, rng, motif):
    near, far, landscape = OUTDOORS[loc]
    b=canvas.box
    canvas.backdrop(landscape,rng)
    canvas.ground(near,far,rng)
    if loc in {'street','city','airport','station'}:
        b(0,3.55,.032,18,2.03,.07,'8c9398')
        b(0,2.45,.03,18,.29,.18,'a79b92')
        for x in range(-7,9,2):
            b(x,3.41,.108,.66,.079,.012,'dac6a1')
    if loc == 'station':
        tracks(canvas,0,3.28,22,2.16)
        b(0,1.85,.03,17,.22,.19,'c79c55')
        b(0,5.09,3.31,18,.87,.18,'564f65')
        b(0,4.73,3.43,18,.29,.16,'6f6978')
        for x in [-7.2,-2.4,2.4,7.2]:
            b(x,5.04,0,.225,.31,3.47,'636272')
        for x in [-4.74,2.02,5.71]:
            wall_lamp(canvas,x,3.5)
    elif loc in {'city','street'}:
        for x in [-6.2,-4.0,4.2,6.2]:
            building=rng.choice(['c18e7e','9ba2a6','bf9c80','838f9c'])
            z=rng.uniform(2.6,4.3)
            b(x,5.09,0,1.91,1.06,z,building)
            b(x,5.09,z,2.02,1.13,.18,'656d80')
            for j in range(3):
                for i in [x-.44,x+.44]:
                    b(i,4.542,.64+j*.49,.29,.036,.26,'ddb681' if canvas.weather=='night' else '9bb9bd',
                      emissive=canvas.weather=='night')
        for x in [-4.1,4.15]:
            wall_lamp(canvas,x,2.25)
    elif loc in {'river','coast'}:
        water='79bdca' if canvas.weather!='night' else '5e80a8'
        b(0,4.29,.0,22,5,.05,water)
        for _ in range(36):
            x,y=rng.uniform(-9,9),rng.uniform(2.07,6.22)
            b(x,y,.051,rng.uniform(.27,.80),.06,.014,rng.choice(['98cbd2','88b8cb','b8ddd6']))
        for x in range(-9,8):
            b(x,2.08+(.14 if x%2 else 0),.02,1.06,.59,.17,'b7aa87' if loc=='coast' else '889280')
        for x in [-4.62,4.82]:
            prop(canvas,'tree',x,1.91,0,.92,rng.choice(PAINT))
    elif loc=='airport':
        for x in [-5.0,4.63]:
            b(x,5.45,0,4.1,1.03,2.24,'a79a9e')
            b(x,4.912,.89,3.7,.12,.78,'8cadbe')
            b(x,4.825,2.19,4.27,.38,.13,'667d93')
    else:
        tree_scale=0.92 if loc=='park' else .76
        for x in [-5.8,-3.53,3.42,5.87]:
            prop(canvas,'tree',x,rng.uniform(3.3,5.2),0,tree_scale*rng.uniform(.77,1.15),rng.choice(PAINT))
        for x in [-4.71,4.59]:
            for step in range(3):
                b(x,5.5+step*.24,0,4.27-step*.70,2.1,.16+step*.22,'9aad87' if loc!='mountain' else 'a5aba5')
        if loc=='sports':
            b(0,4.08,.071,10.5,.052,.016,'e1d2a3')
            b(0,4.09,.04,.07,2.6,.076,'e1d2a3')
            for x in [-4.85,4.85]:
                b(x,4.9,0,.13,.16,2.24,'d3d3b4')
            b(0,4.9,2.29,9.7,.153,.10,'bdbca3')
        if loc=='farm':
            for x in range(-8,8):
                b(x,3.36,.008,.26,1.28,.13,'a17e59')
                for i in range(5):
                    b(x,2.87+i*.24,.12,.16,.17,.21,'70945c')

def stage(canvas, rec, rng, *, actor_draw=person):
    location, motif, action, mood, weather = rec['scene']
    text=rec['text']
    tokens=words_of(text)
    accent=colour_near(text,rng.choice(PAINT))
    if location in {'school','shop','hospital'} and (
        re.search(r'\b(?:walk|go|drive|went)(?:\s+\w+){0,2}\s+to\b', text, re.I) or
        re.search(r'\b(?:shop is closed|store is closed|government opened|new hospital|school starts)\b', text, re.I)
    ):
        location='street' if 'government' not in tokens else 'city'
    if location in ROOMS:
        inside(canvas,location,rng,motif)
    else:
        outside(canvas,location,rng,motif)
    b=canvas.box
    # Separate the strongest objects from the background and give them a surface.
    focal=list(dict.fromkeys(motif))
    train_special='train' in focal and location=='station' and 'midnight' in tokens
    if train_special:
        prop(canvas,'train',-.38,3.28,.14,1.42,'667b9b',turn=math.pi/2)
        prop(canvas,'clock',3.52,2.41,2.27,1.04,'d3ae7e',detail='midnight')
        b(3.52,2.50,0,.13,.22,2.28,'666373')
        canvas.glow(3.52,1.95,2.97,14)
        focal=[name for name in focal if name not in {'train','clock','rails'}]
    if action=='swim':
        b(0,-.1,.011,11.7,3.0,.085,'6fb9c8')
        for _ in range(26):
            b(rng.uniform(-5,5),rng.uniform(-1.5,1.13),.108,rng.uniform(.17,.7),.072,.025,rng.choice(['bce3d5','96cbd0']))
    strong=[name for name in focal if name in BIG]
    furniture=[name for name in focal if name in {'table','chair','bed','sofa','lamp','fridge','door','window','board','bench'}]
    surface='table' in furniture or any(x in SMALL for x in focal)
    if location not in ROOMS and not any(x in FOOD for x in focal):
        surface=any(name in {'book','laptop','cup','paper','cake','money','food','keys'} for name in focal) and action in {'read','work','rest','sit','write','give'}
    if (location,action) in {('cafe','shop'),('shop','shop'),('cafe','sit'),('kitchen','cook')}:
        surface=True
    if any(name in {'bicycle','umbrella','ball','bag','suitcase','dog','cat'} for name in focal) and not any(name in FOOD for name in focal):
        surface=False
    main_x,main_y=rng.uniform(-2.11,-1.83),rng.uniform(-.50,-.23)
    peer_x,peer_y=rng.uniform(1.78,2.06),rng.uniform(-.06,.25)
    person_scale=rng.uniform(1.02,1.12)
    if action in {'walk','run'}:
        main_x,main_y,peer_y=main_x-.24,main_y-.33,peer_y+.55
    elif action in {'help','give'}:
        main_x,peer_x=main_x+.22,peer_x-.38
    elif action in {'rest','sit'}:
        main_y,peer_y=main_y+.48,peer_y-.21
    if train_special:
        main_x,main_y,peer_x,peer_y=-2.04,-1.02,1.97,-.72
        person_scale=1.20
    if location in {'river','coast'} and action=='swim':
        person_scale=1.26
        main_y,peer_y=-.82,-.71
    major_offsets=(.40,-2.27,2.43)
    for i,name in enumerate(strong):
        if name=='rails' and location=='station':
            continue
        x=major_offsets[i]
        y=2.75 if (location not in ROOMS) else 3.1
        scale=.87 if len(strong)==1 else .7
        if name in {'car','train','bus','truck','plane','boat'}:
            scale=1.27 if len(strong)==1 else .92
            y=3.35
        elif name in {'house','school','factory','shop','hospital'}:
            scale=1.12
            y=3.95
        elif name=='pool':
            y=1.26
        elif name in {'stairs','piano'}:
            y=.85
        rail_vehicle=name=='train' and location=='station'
        prop(canvas,name,x,3.28 if rail_vehicle else y,0,scale,accent,turn=math.pi/2 if rail_vehicle else 0)
        if name=='traffic':
            for index in range(2):
                prop(canvas,'car',2.85-index*4.06,4.04+index*.49,0,.65,PAINT[index+1])
    if 'door' in furniture:
        prop(canvas,'door',.06,2.15,0,1.22,accent)
        if action=='open' or re.search(r'\bis open\b',text,re.I):
            b(.00,1.828,.04,1.08,.06,2.24,'413c46')
            b(-.52,1.39,.05,.95,.105,2.19,'bc8a64',rotate=.74)
            b(-.17,1.66,1.21,.081,.095,.078,'efd195')
    if 'board' in furniture:
        prop(canvas,'board',.22,2.28,0,1.33,accent)
    if 'sofa' in furniture:
        prop(canvas,'sofa',.07,1.48,0,1.15,accent)
    if 'bed' in furniture:
        prop(canvas,'bed',.16,1.50,0,1.15,accent)
    if 'chair' in furniture and 'table' not in furniture:
        prop(canvas,'chair',.19,.55,0,.96,accent)
    if surface and 'bed' not in furniture:
        # The table separates speakers while keeping their faces visible above the surface.
        size=(2.68,1.34) if len(focal)>1 else (2.24,1.18)
        for xx in (-size[0]*.413,size[0]*.413):
            for yy in (-size[1]*.39,size[1]*.39):
                b(xx,-.65+yy,.01,.19,.19,1.07,'775d59')
        b(0,-.65,1.08,*size,.162,'b98664')
        b(0,-.65-size[1]*.49,1.08,size[0],.092,.109,'a7745b')
        canvas.shadow(0,-.55,*size,.9)
    others=[name for name in focal if name not in strong and name not in {'table','chair','bed','sofa','door','board'}]
    for i,name in enumerate(others):
        z=1.242 if surface and name in SMALL|{'bag','box','ball'} else .02
        y=-.56 if z>1 else (1.13 if name in {'window','fridge','lamp','bench'} else -.52)
        x=(i-(len(others)-1)/2)*(.96 if z>1 else 1.22)
        scale=.65 if len(others)>1 and z>1 else .85
        if name in {'bicycle','dog','cat','horse','fridge','lamp','bench'}:
            scale=1.04
        if name=='clock':
            time=next((hour for hour in ('midnight','noon','six','seven','late') if hour in tokens), 'generic')
        else:
            time=None
        if name=='keys' and 'bag' in others and re.search(r'\bin\b',text,re.I):
            x=(others.index('bag')-(len(others)-1)/2)*(.96 if surface else 1.22)-.08
            z+=.61
            time='inside'
        if name=='food':
            time=next((label for label in ('chicken','fish','breakfast','sandwich','pizza') if label in tokens),None)
        if name=='money' and ('card' in tokens or rec['id']=='d-26-3'):
            time='card'
        if name=='cat' and 'bed' in furniture and ('under' in tokens or rec['id']=='d-19-3'):
            x,y,scale=.42,.24,.40
            time='under'
        elif name=='keys' and 'book' in others and 'under' in tokens:
            x,z=-.57,z+.022
        prop(canvas,name,x,y,z,scale,accent,detail=time)
        if name=='fire' and 'smoke' in tokens:
            for n, (dx,dz) in enumerate([(0,.48),(-.12,.72),(.27,1.04),(.54,1.27),(.91,1.38)]):
                b(x+dx,y+.05+n*.13,dz,.38+.065*n,.30+.07*n,.28+.055*n,['928685','8c888c','a09a9a','a4a0a2','b9b2a9'][n])
        if name=='cup' and 'hot' in tokens and 'not' not in tokens:
            for k in range(3):
                b(x+(k%2)*.105,y,z+.65+k*.11,.085,.069,.098,'f3e1c6')
        if name in {'cat','dog','bird','apple','cup'} and ('two' in tokens or 'both' in tokens):
            prop(canvas,name,x+1.06,y+.25,z,scale*.75,PAINT[(i+4)%len(PAINT)])
    if location in {'school','community','airport','meeting','station','court'} and len(text)>20 and rng.random()<.52 and not train_special:
        side=rng.choice([-1,1])
        actor_draw(canvas,side*3.73,2.21,rng.randrange(10),'stand','calm',factor=.83,orientation=-.05*side)
    actor=rng.randrange(10)
    partner=(actor+rng.randrange(1,10))%10
    pose=action
    if action=='drive':
        pose='point'
    if action=='ride':
        pose='hold'
    extra='uniform' if train_special or location=='hospital' else 'coat' if weather in {'night','winter','rain'} and location not in ROOMS else None
    actor_draw(canvas,main_x,main_y,actor,pose,mood,factor=person_scale,extra=extra)
    if train_special:
        prop(canvas,'suitcase',peer_x+.88,peer_y-.07,0,.62,'be9873')
    peer_pose='swim' if action=='swim' and 'we' in tokens else 'sit' if action in {'sit','rest'} else 'hold' if action in {'give','shop','help'} else 'listen'
    if action in {'run','walk'} and any(word in tokens for word in ['they','we','together','our']):
        peer_pose=action
    peer_mood='worried' if mood=='upset' and action in {'talk','help','listen'} else 'bright' if mood in {'bright','proud','surprised'} else 'calm'
    actor_draw(canvas,peer_x,peer_y,partner,peer_pose,peer_mood,
           factor=person_scale*rng.uniform(.88,1.01),
           extra='coat' if train_special else None)
