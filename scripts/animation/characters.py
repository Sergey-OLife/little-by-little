"""Original adult characters with sculpted proportions and action poses."""
import math

CAST = (
    ('c38260','362428','cd604c','334b62','52382c'),
    ('e6a981','552d29','278781','3a425f','686b48'),
    ('956145','2a2737','dc9d3f','334d5d','342631'),
    ('edbb9d','564b4b','5e7da7','514358','4b6b78'),
    ('ad755e','56343b','a4476c','3e5263','453232'),
    ('d69772','a55a3d','6c5b9b','424356','63836b'),
    ('eab895','c88d52','507371','615669','4b6d6a'),
    ('805740','332630','8a9148','385365','3e2933'),
    ('bd805e','3c2a39','437d9b','56445e','382938'),
    ('eab08c','8b6f69','b97665','4d4e69','6b5945'),
)


def person(canvas, x, y, palette, pose='talk', mood='calm', *, factor=1, orientation=0, extra=None):
    skin, hair, shirt, trousers, iris = CAST[palette % len(CAST)]
    shirt = {'coat': 'ae5137', 'uniform': '364c66'}.get(extra, shirt)
    orientation += .32 if x < 0 else -.35
    ca, sa = math.cos(orientation), math.sin(orientation)
    seated = pose in {'sit','rest'}
    swimming = pose == 'swim'
    dropping = -.49 if seated else -.87 if swimming else 0
    stride = pose in {'walk','run','leave'}
    wide = [.88, .96, 1.06, .90, 1.10, .99, .88, 1.06, .94, 1.10][palette]
    high = [1.04, 1.0, .99, 1.11, .94, 1.03, .96, 1.05, 1.02, .94][palette]

    def world(px,py,pz):
        return (x + (px*ca - py*sa)*factor, y + (px*sa + py*ca)*factor, pz*factor*high)

    def oval(px,py,pz,w,d,h,paint, yaw=0):
        canvas.oval(*world(px,py,pz), w*factor, d*factor, h*factor*high, paint,
                    rotate=orientation+yaw)

    def limb(a,b,w,d,paint):
        canvas.rod(world(*a), world(*b), w*factor, d*factor, paint)

    if not swimming:
        canvas.shadow(x,y,.83*factor,.62*factor,1.0)
        if seated:
            canvas.box(x,y+.13,.39*factor,.68*factor,.67*factor,.13*factor,'89594f',rotate=orientation)
            for side in (-1,1):
                for dy in (-.20,.22):
                    canvas.box(x+side*.25*factor,y+dy*factor,.015,.073,.073,.41*factor,'765145')
        for side in (-1,1):
            hip=(side*.158,0,.95+dropping)
            knee=(side*.195, -.41 if seated else -.22*side if stride else -.018, .51+dropping*.14)
            ankle=(side*.215, -.42 if seated else -.34*side if stride else -.005, .13)
            limb(hip,knee,.32*wide,.37,trousers)
            limb(knee,ankle,.255*wide,.28,trousers)
            oval(ankle[0],ankle[1]-.09,.095,.31,.52,.187,'433747')
            oval(ankle[0],ankle[1]-.115,.059,.325,.53,.066,'8e7063')

    oval(0,.02,1.00+dropping,.74*wide,.47,.49,shirt)
    oval(0,.015,1.32+dropping,.80*wide,.52,.85,shirt)
    oval(0,-.012,1.64+dropping,.46,.44,.20,shirt)
    oval(0,-.038,1.70+dropping,.32,.32,.35,skin)
    if extra == 'coat':
        oval(.015,-.065,1.67+dropping,.51,.48,.15,'dbae70')
        oval(.055,-.279,1.51+dropping,.17,.074,.32,'e7b982')
    if extra == 'uniform':
        oval(.20,-.243,1.49+dropping,.11,.033,.087,'e5bd73')
    for side in (-1,1):
        active = side == (1 if x<0 else -1) or pose in {'cheer','carry','read','swim'}
        z = dropping
        shoulder = (side*.34*wide,.00,1.53+z)
        elbow=(side*.53,.025,1.19+z)
        hand=(side*.51,-.044,.84+z)
        if active:
            lifts = {'point':1.79,'phone':1.99,'listen':1.98,'cheer':1.97,'swim':1.38,'give':1.15,
                     'shop':1.29,'help':1.24,'hold':1.19,'talk':1.34,'open':1.43,'close':1.30,
                     'read':1.15,'write':1.05,'cook':1.11,'carry':1.16,'work':1.13,'look':1.40}
            if pose in lifts:
                long = pose in {'point','give','help','close','open','swim','cheer','shop'}
                default_x = .48 if pose in {'phone','listen'} else .75 if long else .43
                hand=(side*default_x+side*.025,-.25 if pose in {'phone','listen'} else -.58,lifts[pose]+z)
                elbow=(side*(.56 if not long else .62),-.14 if long else -.18,1.18+z)
                if pose in {'listen','phone'}:
                    elbow=(side*.58,-.28,1.40+z)
        if stride:
            elbow=(side*.48,side*.19,1.24+z)
            hand=(side*.53,side*.27-.13,1.10+z)
        if seated and pose in {'sit','rest'}:
            elbow=(side*.49,-.12,1.11+z)
            hand=(side*.22,-.46,.92+z)
        limb(shoulder,elbow,.275,.29,shirt)
        oval(*elbow,.246,.25,.25,shirt)
        limb(elbow,hand,.224,.22,shirt)
        oval(*hand,.177,.164,.202,skin)
        oval(hand[0]-side*.051,hand[1]-.05,hand[2]+.028,.086,.087,.113,skin)
        if active and pose == 'point':
            tip=(hand[0]+side*.20,hand[1]-.062,hand[2]+.15)
            limb(hand,tip,.069,.063,skin)
        if active and pose == 'phone':
            canvas.box(*world(hand[0]-side*.044,hand[1]-.060,hand[2]-.13),.105*factor,.069*factor,.26*factor,'252f4f',rotate=orientation)

    def head(px,py,pz,w,d,h,paint,yaw=0):
        oval(px*wide,py,pz+dropping,w*wide,d,h,paint,yaw)

    long_hair = palette in {1,4,8}
    head(0,.129,2.10,.78,.65,.86 if long_hair else .68,hair)
    if long_hair:
        for side in (-1,1):
            head(side*.325,.092,1.94,.22,.54,.73,hair,side*.16)
    if palette == 5:
        head(.26,.28,2.40,.38,.42,.36,hair)
    head(0,-.035,2.10,.733,.638,.79,skin)
    head(0,-.087,1.93,.55,.507,.459,skin)
    if palette in {0,3,7,9}:
        head(0,-.25,1.907,.478,.24,.284,hair)
        head(0,-.302,1.958,.355,.171,.17,skin)
    for side in (-1,1):
        head(side*.368,-.036,2.039,.173,.217,.238,skin)
        head(side*.405,-.123,2.035,.079,.082,.106,'b77965')
        head(side*.235,-.276,2.026,.18,.099,.199,skin)
    head(0,.030,2.394,.764,.64,.29,hair)
    swept = palette % 2 == 0
    if palette in {2,7}:
        for i in range(8):
            spread=(i%4-.5)*.156-.14
            head(spread,-.19+(i//4)*.27,2.448+(i%3)*.022,.219,.269,.238,hair)
    else:
        for i in range(5):
            spread=(i-2)*.142
            dz = .023 * i if swept else -.020 * i
            head(spread,-.221,2.373+dz,.26,.28,.23+(.05 if i < 2 else 0),hair, .23*spread)
        head(-.315,.008,2.259,.159,.483,.42,hair)
        head(.325,.015,2.247,.143,.484,.405,hair)
    if extra=='uniform':
        head(0,.012,2.493,.77,.651,.161,'263b55')
        head(0,-.265,2.427,.64,.46,.092,'30445e')
        head(0,-.273,2.481,.097,.09,.084,'dcb76b')

    focus = .035 if x < 0 else -.031
    open_eye = .167 if mood in {'worried','surprised','curious'} else .12 if mood in {'tired','upset'} else .145
    for side in (-1,1):
        dx=side*.157
        head(dx,-.329,2.144,.181,.091,open_eye,'f7ede4')
        head(dx+focus,-.371,2.142,.073,.035,open_eye*.79,iris)
        head(dx+focus,-.387,2.141,.041,.024,open_eye*.49,'252639')
        head(dx+focus-.016,-.396,2.168,.017,.012,.022,'fff4dd')
        tilt = .045*side if mood=='upset' else -.045*side if mood=='worried' else .019*side
        brow_z = 2.265 if mood in {'curious','worried','surprised'} else 2.247
        def brow_point(px,pz):
            return world(px*wide,-.328,pz+dropping)
        canvas.rod(brow_point(dx-.074,brow_z+tilt), brow_point(dx+.074,brow_z-tilt),.041*factor,.055*factor,hair)
    head(0,-.338,2.062,.115,.117,.146,skin)
    head(0,-.375,2.032,.147,.127,.080,skin)
    lips = '704342' if palette in {2,4,7,8} else '9c554e'
    excited=mood in {'bright','proud'}
    if mood in {'worried','surprised'}:
        head(0,-.337,1.937,.126,.061,.133,lips)
        head(0,-.363,1.947,.075,.029,.084,'5b333c')
    else:
        chin=1.950 if excited else 1.965
        head(0,-.339,chin,.247 if excited else .193,.064,.094 if excited else .054,lips)
        if excited:
            head(0,-.371,chin+.016,.199,.026,.037,'fff1e5')
        for side in (-1,1):
            head(side*(.10 if excited else .085),-.331,chin+(.022 if mood!='upset' else -.018),.062,.049,.038,lips)
    if palette in {3,8}:
        for side in (-1,1):
            points = [(side*.154 + .116*math.cos(i*math.tau/12),-.400,2.143+.092*math.sin(i*math.tau/12)) for i in range(13)]
            for a,b in zip(points,points[1:]):
                canvas.rod(world(a[0],a[1],a[2]+dropping),world(b[0],b[1],b[2]+dropping),.024*factor,.024*factor,'54404a')
