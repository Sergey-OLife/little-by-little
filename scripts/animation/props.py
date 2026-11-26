"""Sculpt the everyday objects whose shape carries the sentence's meaning."""
import math


def draw(canvas, name, x, y, z, scale, accent, detail, turn):
    c,s=math.cos(turn),math.sin(turn)
    crouch=.67 if name=='cat' and detail=='under' else 1

    def point(a,b,h):
        return (x+(a*c-b*s)*scale,y+(a*s+b*c)*scale,z+h*scale*crouch)

    def oval(a,b,h,w,d,t,colour):
        canvas.oval(*point(a,b,h),w*scale,d*scale,t*scale*crouch,colour,rotate=turn)

    def rod(a,b,w,d,colour):
        canvas.rod(point(*a),point(*b),w*scale,d*scale,colour)

    def loop(radius,a,b,h,w,colour, vertical=False, start=0,end=math.tau):
        path=[]
        for i in range(13):
            angle=start+(end-start)*i/12
            u,v=math.cos(angle)*radius,math.sin(angle)*radius
            path.append((a+u,b,h+v) if vertical else (a+u,b+v,h))
        for left,right in zip(path,path[1:]):
            rod(left,right,w,w,colour)

    if name=='tree':
        rod((0,0,.0),(.10,.11,1.66),.29,.25,'806052')
        for a,b,h in [(-.51,.05,1.80),(.50,-.05,1.84),(.025,.30,2.43)]:
            rod((.05,0,1.06),(a,b,h),.15,.17,'92705a')
        for a,b,h,r,col in [(-.40,-.09,1.83,.93,'6c9b62'),(.46,.03,1.86,1.00,'629870'),
                            (0,-.23,2.08,1.14,'77a26a'),(-.05,.22,2.48,1.22,'85a96b'),
                            (.30,-.04,2.37,.93,'82a568'),(-.30,.30,2.23,1.00,'769965')]:
            oval(a,b,h,r,r*.91,r*.94,col)
    elif name in {'cat','dog'}:
        cat=name=='cat'
        fur='a76e46' if cat else 'b38866'
        oval(0,0,.32,.83,.39,.47,fur)
        for a in (-.28,.22):
            for b in (-.119,.109):
                oval(a,b,.15,.155,.16,.28,fur)
                oval(a+.035,b-.018,.071,.206,.19,.12,'d6af85')
        oval(.34,-.049,.48,.42,.392,.416,fur)
        oval(.43,-.186,.41,.282,.198,.159,'d6b292')
        if cat:
            rod((.20,-.083,.54),(.18,-.066,.79),.10,.11,fur)
            rod((.48,-.083,.54),(.52,-.061,.762),.10,.11,fur)
            rod((-.33,.018,.40),(-.58,.08,.58),.105,.103,fur)
            rod((-.58,.08,.58),(-.67,.105,.82),.091,.094,fur)
        else:
            oval(.22,-.104,.51,.139,.161,.30,'85684f')
            oval(.51,-.08,.48,.146,.16,.31,'85684f')
            rod((-.33,.04,.35),(-.61,.086,.62),.118,.116,fur)
        for a in (.262,.448):
            oval(a,-.224,.512,.068,.046,.077,'39323c')
        oval(.428,-.288,.422,.094,.052,.064,'593d3c')
    elif name=='keys':
        height=.072 if detail=='inside' else .052
        loop(.132,-.18,0,height,.039,'d9bb76')
        for b in (-.075,.065):
            oval(-.03,b,height,.213,.106,.052,'d9bb76')
            rod((-.04,b,height),(.227,b+.023,height),.072,.059,'d9bb76')
            rod((.21,b,height),(.262,b-.072,height),.062,.057,'c7965b')
    elif name=='bag':
        oval(0,.025,.299,.98,.592,.59,accent)
        oval(0,.038,.521,.83,.476,.143,'4a525c')
        oval(0,-.143,.526,.89,.180,.189,accent)
        oval(0,.216,.547,.89,.180,.206,accent)
        for b in (-.16,.19):
            loop(.276,0,b,.52,.075,'93674c',vertical=True,start=0,end=math.pi)
    elif name in {'cup','glass'}:
        material='d7c7b2' if name=='glass' else 'd5be92'
        oval(0,0,.047,.65,.59,.088,'d9c5a4')
        oval(0,0,.233,.46,.46,.43,accent if name=='cup' else '92b9c8')
        oval(0,0,.387,.469,.45,.085,material)
        oval(0,0,.405,.397,.39,.055,'765045' if name=='cup' else '8eb6bf')
        if name=='cup':
            loop(.129,.241,0,.267,.065,accent,vertical=True,start=-math.pi/2,end=math.pi/2)
    elif name=='apple':
        for a,t in [(-.105,accent),(.099,'b8584a')]:
            oval(a,0,.245,.382,.43,.46,t)
        rod((0,0,.41),(.031,-.026,.56),.044,.052,'856149')
        oval(.10,.028,.529,.183,.072,.06,'79a660')
    elif name=='bread':
        oval(0,0,.23,.89,.58,.461,'be7646')
        oval(0,-.023,.299,.818,.55,.322,'d39355')
        for a in (-.23,.0,.23):
            rod((a,-.196,.38),(a+.066,.149,.442),.051,.068,'e8bc7d')
    elif name=='heart':
        for a in (-.174,.174):
            oval(a,0,.54,.405,.19,.409,'c75c67')
            rod((a,0,.46),(0,0,.17),.325,.16,'c75c67')
    elif name=='clock':
        oval(0,0,.63,1.23,.284,1.23,'845c54')
        oval(0,-.157,.63,1.08,.098,1.08,'eccfa2')
        for i in range(12):
            theta=math.tau*i/12
            a,b=.443*math.sin(theta), .442*math.cos(theta)
            oval(a,-.216,.63+b,.038 if i%3 else .058,.021,.038 if i%3 else .058,'9d765f')
        hour, minute = {'midnight':(0,0),'noon':(0,0),'six':(6,0),'seven':(7,0),'late':(10,0)}.get(detail,(3,0))
        for value, length, width in [(minute,.37,.046),(hour,.251,.059)]:
            theta=math.tau*value/12
            rod((0,-.225,.63),(length*math.sin(theta),-.229,.63+length*math.cos(theta)),width,.024,'6a464c')
        oval(0,-.25,.63,.068,.028,.064,'a16c58')
    else:
        return False
    if z<.06:
        canvas.shadow(x,y,.85*scale,.82*scale,1.1*scale)
    return True
