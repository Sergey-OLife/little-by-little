"""Original adult block-figure cast, facial expressions and poses."""

CAST = (
 ('c68765','2d222c','d06742','34465a'),
 ('e5ad7c','4d2c34','298e83','344267'),
 ('945f45','242435','e0a737','334d5d'),
 ('efc2a0','242d3e','708bb8','473847'),
 ('ac7656','593342','ae546d','3a455e'),
 ('da9b73','a6643e','645b9a','3f4656'),
 ('edb291','efb75b','496971','5f4b68'),
 ('74513f','241f2b','98a45a','334353'),
 ('bd8564','342741','497cba','4e4357'),
 ('e7aa87','765254','bd776d','424165'),
)
EYEBROW='342731'

def person(canvas, x, y, palette, pose='talk', mood='calm', *, factor=1, orientation=0, extra=None):
    skin,hair,shirt,trousers=CAST[palette % len(CAST)]
    if extra in {'coat','uniform'}:
        shirt={'coat':'ce7652','uniform':'527082'}[extra]
    def part(dx,dy,z,w,d,h,color, *, tilt=0):
        canvas.box(x+dx*factor,y+dy*factor,z*factor,w*factor,d*factor,h*factor,color,tilt=tilt,rotate=orientation)
    seated=pose in {'sit','rest'}
    swimming=pose=='swim'
    base=-.40 if seated else -1.11 if swimming else 0
    moving=pose in {'walk','run','leave','ride'}
    canvas.shadow(x,y,.95*factor,.58*factor,1.25)
    if not swimming:
        if seated:
            part(-.25,-.12,.37,.38,.65,.29,trousers)
            part(.25,-.12,.37,.38,.65,.29,trousers)
            for dx in [-.25,.25]:
                part(dx,-.38,.10,.31,.28,.42,trousers)
                part(dx,-.47,.03,.35,.43,.15,'312e3b')
        else:
            for i,dx in enumerate([-.245,.245]):
                step=([.22,-.22][i] if moving else 0)
                part(dx,step,.13,.37,.38,.81,trousers,tilt=(.23 if i==0 else -.24) if moving else 0)
                part(dx,step-.11,.04,.40,.59,.155,'31333e')
                part(dx,step-.23,.09,.38,.31,.057,'5d6571')
    part(0,0,.88+base,.84,.50,.9,shirt)
    part(0,-.265,1.53+base,.34,.035,.17,skin)
    part(0,-.272,1.0+base,.07,.025,.57,'7d5a53')
    if extra in {'coat','uniform'}:
        part(.25,-.265,1.34+base,.14,.032,.12,'eac07d' if extra=='uniform' else 'b75c3e')
    elif palette%3==1:
        part(-.22,-.264,1.24+base,.14,.03,.105,'e6d4bd')
    if seated:
        part(0,.17,.49,.88,.57,.116,'966d54')
        part(-.36,.34,.04,.10,.10,.47,'664f49')
        part(.38,.34,.04,.10,.10,.47,'664f49')
    for i,side in enumerate([-1,1]):
        lively = side == (-1 if palette%3==0 else 1)
        if pose in {'talk','give','hold','point','carry','help','shop','cook','phone','read','write','close','open','cheer','work','listen','look'} and (lively or pose in {'carry','cheer','read'}):
            lift={'point':.48,'cheer':.67,'phone':.58,'close':.28,'open':.35,'help':.19,'work':.09,'write':.03,
                  'look':.13,'listen':.31,'cook':.06,'give':.21,'hold':.20,'carry':.07,'read':.04,'talk':.26,'shop':.13}.get(pose,.14)
            reach=.43 if pose in {'point','give','help','close','open','shop'} else .22
            dx=side*(.49+reach*.36)
            part(side*.50,-.04,1.09+base,.26,.33,.55,shirt,tilt=.23)
            part(dx,-.28-reach*.45,1.07+base+lift,.25,.43,.22,shirt)
            part(dx,-.48-reach*.45,1.10+base+lift,.24,.25,.22,skin)
            if pose=='point':
                part(dx,-.64-reach*.45,1.26+base+lift,.102,.26,.079,skin)
            if pose=='phone':
                part(dx,-.57-reach*.45,1.22+base+lift,.15,.067,.32,'263a49')
        elif moving:
            swing=.23 if side==1 else -.18
            part(side*.53,swing,1.05+base,.27,.31,.54,shirt,tilt=-swing)
            part(side*.53,swing-.022,.98+base,.243,.28,.16,skin,tilt=-swing)
        else:
            part(side*.54,0,1.02+base,.26,.33,.61,shirt)
            part(side*.54,-.012,.88+base,.24,.29,.17,skin)
    part(0,0,1.72+base,.31,.34,.24,skin)
    part(0,-.021,1.84+base,.84,.70,.77,skin)
    part(0,.026,2.44+base,.90,.76,.27,hair)
    part(-.36,-.004,2.16+base,.19,.75,.44,hair)
    part(.35,.055,2.19+base,.19,.63,.39,hair)
    for j in range(5):
        dx=-.33+j*.155
        part(dx,-.367,2.53+base-(j%3)*.047,.156,.063,.124+(j%2)*.045,hair)
    part(-.36,.07,2.61+base,.46,.43,.15,hair)
    if palette in {1,4,8}:
        part(.39,.145,1.91+base,.21,.41,.54,hair)
        part(-.42,.14,2.02+base,.21,.39,.40,hair)
        part(.02,.31,1.97+base,.81,.22,.68,hair)
    elif palette in {2,7}:
        for dx,dy,z in [(-.30,.04,2.71),(-.11,.15,2.72),(.13,.02,2.75),(.34,.20,2.69),(.02,-.09,2.73)]:
            part(dx,dy,z+base,.18,.18,.14,hair)
    elif palette==5:
        part(.39,.33,2.38+base,.26,.26,.34,hair)
        part(.47,.38,2.24+base,.16,.20,.19,'bd8b5d')
    if extra=='uniform':
        part(0,-.051,2.66+base,.89,.71,.13,'354c66')
        part(0,-.36,2.60+base,.80,.37,.069,'385370')
        part(0,-.432,2.69+base,.151,.047,.060,'d7b982')
    if palette%4==0:
        part(-.45,.23,2.38+base,.19,.27,.31,hair)
    for side in [-1,1]:
        dx=side*.185
        part(side*.435,-.040,2.02+base,.16,.20,.23,skin)
        raised=mood in {'curious','surprised','worried'}
        brow=2.455+base+(side*.015 if raised else 0)
        for j in [-1,0,1]:
            offset=(j*side*.018 if mood in {'upset','worried'} else 0)
            part(dx+j*.066,-.393,brow+offset,.071,.032,.046,EYEBROW)
        eyeh={'surprised':.132,'tired':.059,'worried':.104,'upset':.082}.get(mood,.101)
        part(dx,-.402,2.31+base,.154,.039,eyeh,'f8e6ce')
        part(dx + (0.032 if palette%2==0 else -0.022),-.426,2.31+base,.064,.029,eyeh*.94,'2f2b3d')
        part(side*.285,-.383,2.17+base,.117,.024,.057,'d58b78')
    part(.007,-.405,2.217+base,.093,.069,.083,skin)
    lip='743f47'
    if mood in {'surprised','worried'}:
        part(-.01,-.382,2.020+base,.147,.051,.125,lip)
    else:
        smile=mood in {'bright','proud','calm'}
        part(0,-.385,2.065+base,.209 if smile else .15,.042,.047,lip)
        for side in [-1,1]:
            dz=.037 if smile else -.023 if mood=='upset' else 0
            part(side*.122,-.382,2.063+base+dz,.05,.037,.041,lip)
        if mood in {'bright','proud'}:
            part(0,-.409,2.078+base,.158,.018,.031,'ffdfbc')
    if palette in {3,8} and extra != 'coat':
        for side in [-1,1]:
            part(side*.178,-.435,2.283+base,.23,.032,.031,'5c4b4a')
            part(side*.178,-.435,2.427+base,.23,.032,.031,'5c4b4a')
            part(side*.288,-.435,2.291+base,.026,.035,.143,'5c4b4a')
        part(0,-.435,2.358+base,.097,.025,.033,'5c4b4a')
