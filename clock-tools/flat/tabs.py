import sys,io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from asm import *
FM="4.159"; RNG=range(1,27)
def save(n,t): json.dump(t,open(O+n+'.tab.txt','w'),indent=1,ensure_ascii=False)
S=[f's{i}' for i in RNG]; T_=TURNS; both=lambda a,b:b if H else a
ACT={}; exec("",ACT)
BUD={'v':(4.5,19.4,182),'h':(6.9,19.4,217)}[V]; KP=.0035; GOV=78/14
mir=S+[f'{p}_{i}{q}' for i in RNG for p,q in(('axle',''),('clip',''),('lever',''),('ball',''),('tape','a'),('tape','b'),('grub','a'),('grub','b'))]+([f'tail_{i}' for i in RNG]+[f'nut_{i}{q}' for i in RNG for q in 'ab' if f'nut_{i}{q} =' in open(O+'main.asm.txt').read()] if H else [])
names=set(re.findall(r'^  use (\w+) =',open(O+'main.asm.txt').read(),re.M)); mir=[m for m in mir if m in names]
cams=[f'cam_{i}{q}' for i in RNG for q in 'ab']; gov=['arbor_g1','arbor_g2','long_pinion_1','long_pinion_2','governor_wheel_1','governor_wheel_2','arbor_h1','arbor_h2','disc_pinion_1','disc_pinion_2']; discs=['disc_1','disc_2']; hold_=[n for n in names if n.startswith('holder_') and 'screw' not in n]
let={f'k{i}':f"{TB:.6f} * cos({'-' if H else ''}360 deg * turns + {PSI[i-1]} deg)" for i in RNG}
let.update({f'tilt{i}':f"asin(k{i} * {(D_+TR)/D_:.6f} / sqrt(1 + k{i}^2)) - atan(k{i})" for i in RNG}); let['cam']=f"{'-' if H else ''}360 deg * turns"
up_=both("left and right","up and down")
save('motion',{"title":"Show motion","about":"Follow the drive, part by part","show":"model","format":FM,"headline":"Slats tip "+up_,"look":[-.35,-1,.12],
 "let":{**let,"hours":f"{f(T_)} * pace"},
 "rows":[{"name":"Waves since winding","slider":"turns","range":[0,3],"start":0,"step":.01,"play":True},
  {"name":"One wave takes","slider":"pace","range":["1.5 min","6 min"],"start":f"{round(BUD[2]/30)/2} min","step":"0.5 min","shownAs":"time","note":"A guess until you set the magnets. See the bench tests in Build it."},
  {"name":"Runs for","value":"{hours as time}","color":"green","note":f"{T_:.0f} waves from fully wound to 40 mm above the floor, at that pace."},
  {"name":"Weight","parts":["weight","cord"],"color":"red","value":f"{FALL:.1f} mm a wave","note":"To wind it, lift it slowly. A light spring in the drum takes up the cord, and a ratchet holds it."},
  {"name":"Slanted cams","parts":cams,"color":"orange","value":"One for each slat","zoom":True,"look":[-.5,-1,.35],"hide":mir,"note":"Each is a slot tilted 25° round one long shaft. As it turns, the slot rocks its slat both ways, 24° each. No springs. The next one is turned 20°, which makes the wave."},
  {"name":"Gears","parts":["great_wheel","second_wheel","cam_pinion","bevel_arbor","bevel_shaft"],"color":"yellow","value":"36 turns to 1","zoom":True,"look":[-.2,-1,.3],"hide":mir+['front_plate'],"note":"The drum turns once while the camshaft turns 36 times. A bevel pair turns the corner."},
  {"name":"Two magnet brakes","parts":gov+discs+hold_,"color":"purple","value":"No contact","zoom":True,"look":[.25,-1,.25],"hide":mir+['front_plate'],"note":"Aluminium discs spin between magnets, which drag harder the faster they go. Each has its own gears. If one drops out, the other is meant to hold the pace to about double."},
  {"name":"Catch on the drum","parts":["catch_ring","catch_pawl_1","catch_pawl_2"],"color":"blue","value":"Meant to stop a fall","zoom":True,"look":[-.2,-1,.4],"hide":mir+['front_plate'],"note":"If the drum ever races, two pawls are meant to fly out into the fixed ring. Prove it with a drop test before you hang the brass."}],
 "note":"The weight's fall is to scale: "+f"{FALL:.1f} mm a wave."})
save('runtime',{"title":"Check runtime","about":"Estimate hours for your friction","show":"model","format":FM,"look":"front","suggested":True,"headline":"About {T_run as time} a winding",
 "let":{"at_shaft":f"(kg * gravity * {RD} mm - 12 N·mm) * 0.87 / 36","spare":"at_shaft - drag","T_turn":f"if(spare > 0, 360 deg * {GOV**2:.3f} * pairs * brake / spare)","T_run":f"T_turn * {T_:.1f}"},
 "rows":[{"name":"Weight","slider":"kg","range":["3 kg","6 kg"],"start":"5 kg","step":"0.25 kg","shownAs":"mass"},
  {"name":"Friction, all slats","slider":"drag","range":["2 N·mm","20 N·mm"],"start":f"{BUD[0]} N·mm","step":"0.5 N·mm","shownAs":"torque","note":"At the camshaft, as measured on the bench. Estimates: "+both("2 good, 4.5 expected, 11 poor.","3 good, 7 expected, 15 poor.")+" Bearings left greased would take over 30, and it would not run."},
  {"name":"Magnet pairs in","slider":"pairs","range":[1,4],"start":4,"step":.25},
  {"name":"One pair's drag","slider":"brake","range":["0.002 N·m·s/rad","0.005 N·m·s/rad"],"start":f"{KP} N·m·s/rad","step":"0.00025 N·m·s/rad","shownAs":"turnDamping","note":"The least certain number here. Time one wave to find yours."},
  {"name":"Drive at the camshaft","parts":["hex_bar"],"color":"orange","value":"{at_shaft as torque}"},
  {"name":"Drive over friction","value":"{at_shaft / drag}","color":"green","warn":"2 - at_shaft / drag","note":"Keep this above 2, so it starts by itself anywhere in a wave."},
  {"name":"One wave takes","parts":discs,"color":"purple","value":"{T_turn as time}"}],
 "note":"Estimate from hand formulas. Nothing here has been built or measured."})
# ---- try it: slats swing by timed drives, one wave in PER seconds
PER=12.; st=[]
w0=START%360; til=lambda i,w:math.degrees(tilt(rad(SG*w+PSI[i])))
for i in range(26):
    ph=(SG*w0+PSI[i])%360; t=0.                          # phase now; extremes at 0 (+) and 180 (-)
    nxt=(180-ph%180)/360*PER if SG>0 else ((ph%180) or 180)/360*PER
    k=(round((ph+180-ph%180)/180) if SG>0 else round((ph-((ph%180) or 180))/180)); 
    for q in range(3):
        sign=1 if k%2==0 else -1; d=nxt if q==0 else PER/2
        if d>.15: st.append({"t":f"{t+.5:.3f} s","for":f"{d:.3f} s","drive":f"tilt{i+1}","to":f"{sign*AMP:.2f} deg","most":"0.5 N·m","hand":False})
        t+=d; k+=SG
tot=PER*1.5
wt=f"{360*tot/PER:.0f} deg"
camstep={"t":"0.5 s","for":f"{tot:.2f} s","drive":"cam","to":f"{SG*(START+540):.2f} deg","most":"5 N·m","hand":False}
st2=[dict(x) for x in st]
save('try_it',{"title":"Try it","show":"world","format":FM,"physics":8,"result":"illustrated","place":{"like":"living_room","wall":"all.ymax"},
 "design":{"fixed":True,"finish":{m:"mirror" for m in S},"flexible":[f"ball_{i}" for i in RNG]+[f"lever_{i}" for i in RNG]+["weight","cord","drum","drum_lid","great_wheel","catch_ring","catch_pawl_1","catch_pawl_2","ratchet_pawl_1","ratchet_pawl_2","catch_screw_1","catch_screw_2","ratchet_screw_1","ratchet_screw_2"]},
 "joints":{**{f"catch_{k}":{"spring":"0.0002 N·m/deg","rest":f"{1 if not H else -1} * 17 deg","damping":"0.000001 N·m·s/deg"} for k in(1,2)},**{f"ratchet_{k}":{"spring":"0.0002 N·m/deg","rest":"0 deg","damping":"0.000001 N·m·s/deg"} for k in(1,2)}},
 "camera":{"from":["18 deg","4 deg"],"at":[0,0,both("1150 mm","1230 mm")],"span":both("2700 mm","3000 mm")},
 "scenes":[{"title":"Slats tipped by motors, drive not simulated","duration":"12.4 s","expect":[],"steps":[{"t":0,"button":"Show the slats moving","restarts":True}]+st}]})
print(len(st),'drives')
# ------------------------------------------------ build it
AT=open(O+'main.asm.txt').read(); has=lambda n:n in names
U_,V_,Zf=("+x","+z","-y") if not H else ("+z","-x","-y"); neg_=lambda d:{'+':'-','-':'+'}[d[0]]+d[1]; BKD="+y"
def add(x,on,frm,**k):
    x=[n for n in(x if isinstance(x,list) else [x]) if has(n)]; return [dict({"add":x if len(x)>1 else x[0],"on":on,"from":frm},**k)] if x else []
td=lambda i:rad(til(i-1,START)); bk_=lambda i:[round(x,4) for x in Dm(math.sin(td(i)),0,-math.cos(td(i)))]; sd_=lambda i:[round(x,4) for x in Dm(math.cos(td(i)),0,math.sin(td(i)))]
slatm=[]
for i in RNG:
    s=f's{i}'; BKD=bk_(i); slatm+=([{"on":s}] if i==1 else [])+add([f'tape_{i}a',f'tape_{i}b'],s,BKD,glue=True)+add([f'clip_{i}',f'lever_{i}'],s,BKD,glue=True)+add(f'ball_{i}',f'lever_{i}',BKD,by="screw")
    if H: slatm+=(add(f'nut_{i}a',f'clip_{i}',BKD)+add(f'tail_{i}',f'clip_{i}',BKD,by="screw")) if i in(1,26) else (add(f'tail_{i}',f'clip_{i}',BKD,by="screw")+add(f'nut_{i}b',f'clip_{i}',BKD)+add(f'nut_{i}a',f'clip_{i}',BKD))
BKD="+y"
shaft=[{"on":"hex_bar"}]; prev='hex_bar'; order=[]
for i in RNG:
    order.append([f'cam_{i}a',f'cam_{i}b']); g=f'gap_{i}'
    if has(g): order.append(g)
    elif has(f'journal_{i}'): order.append(f'journal_{i}')
    elif i<26: order+=['bevel_sleeve','bevel_shaft']
for n in order:
    shaft+=add(n,'hex_bar',U_ if 1 else '')
    if isinstance(n,str) and n.startswith('journal_'): k=n[8:]; last=int(k)==GAPS[-1]+13; shaft+=(add(f'ring_{k}',n,U_)+add(f'bracket_{k}',f'ring_{k}',U_)) if last else (add(f'bracket_{k}',n,U_)+add(f'ring_{k}',n,U_))
pick=lambda *p:[n for n in sorted(names) if any(re.fullmatch(q,n) for q in p)]
move=[{"on":"chassis","up":Zf}]+add(pick(r'seat_\w+l'),'chassis',Zf)+add('post','chassis',BKD)+add('bearing_w1','great_wheel',BKD,by="press")
gov1=lambda s:[{"on":f'arbor_g{s}'}]+add(f'long_pinion_{s}',f'arbor_g{s}',Zf)+add(f'grub_g{s}',f'long_pinion_{s}',V_,by="screw")+add(f'governor_wheel_{s}',f'long_pinion_{s}',Zf)+add(f'sleeve_g{s}',f'arbor_g{s}',Zf)
hub=lambda s:[{"on":f'disc_pinion_{s}'}]+add(f'disc_{s}',f'disc_pinion_{s}',BKD)+add(pick(rf'disc_screw_{s}\d'),f'disc_{s}',BKD,by="screw")+add(f'arbor_h{s}',f'disc_pinion_{s}',BKD,by="press")+add([f'sleeve_h{s}a'],f'arbor_h{s}',BKD)+add([f'sleeve_h{s}b'],f'arbor_h{s}',Zf)
dirw=lambda n:[round(x,4) for x in Dm(math.cos(rad(MAG[int(n[7])-1]['ab'.index(n[8])])),math.sin(rad(MAG[int(n[7])-1]['ab'.index(n[8])])),0)]
mags=[]
for n in sorted(hold_): mags+=[{"on":n}]+add([f'magnet_{n[7:]}_low',f'magnet_{n[7:]}_high'],n,None,glue=True) if 0 else [{"on":n}]+[dict(x,slide=[0,sg,0]) for q,sg in(('low','-7 mm'),('high','7 mm')) for x in add(f'magnet_{n[7:]}_{q}',n,f'{"-y" if q=="low" else "+y"}',glue=True)]
for n in sorted(hold_): mags+=add(n,f'disc_{n[7]}',dirw(n))
train=[{"on":"chassis"}]+add('sleeve_p1','post',Zf)+add('great_wheel','post',Zf)+[]
two=lambda f_:[x for s in '12' for x in f_(s)]
drumv=[{"on":"drum"}]+add('bearing_d1','drum',BKD,by="press")+[x for s in '12' for x in add(f'ratchet_pawl_{s}','drum',BKD)+add(f'ratchet_screw_{s}',f'ratchet_pawl_{s}',BKD,by="screw")]+add('takeup_spring','drum',Zf)+add('spring_core','takeup_spring',Zf)+[{"on":"drum_lid"}]+add('bearing_d2','drum_lid',Zf,by="press")+[x for s in '12' for x in add(f'catch_pawl_{s}','drum_lid',Zf)+add(f'catch_screw_{s}',f'catch_pawl_{s}',Zf,by="screw")]
SH=[f's{i}' for i in RNG]
slatfit=[]
for i in RNG: slatfit+=add(f's{i}','chassis',Zf)+add(f'axle_{i}',f's{i}',V_)+add([f'grub_{i}a',f'grub_{i}b'],f's{i}',sd_(i),by="screw")
dirv=both("the top","the left"); first=both("the left end","the bottom")
steps=[
 {"title":"Dress the 26 slats","note":"Number each slat on its back. Its mirror faces away from you.\nLay a straight rod in both clips as a guide, then tape the clips on: plain clip toward "+both("the bottom","the right")+", lever clip toward "+dirv+". Press hard for 30 seconds.\nThe clips' outer ends are 208 mm apart. A strip of wood with two stops makes this quick.\nScrew a ball stud into each lever until 12 mm of it shows.\nFile the sawn edges and corners round first. They sit at face height.","moves":slatm}]
if H: steps.append({"title":"Balance each slat","note":"Put a slat on its rod in two spare bearings. If the mirror side sinks, screw the nuts farther out. If it rises, bring them in.\nStop when it stays level at any angle, then lock the nuts together. Slats 1 and 26 use the small block. File it, or add tape.\nThis is what makes the horizontal version run. Don't skip it.\nUntil the camshaft is in, keep slats from swinging opposite ways. Neighbours' nuts can touch then. The cams keep them 20 mm apart.","show":SH})
steps+=[
 {"title":"Press 52 bearings into the tray","note":"Wash them first in brake cleaner and give each one drop of thin oil. Left greased, they stop the clock.\nFlanges face out.","moves":[{"on":"chassis","up":Zf}]+add(pick(r'bearing_\d+a'),'chassis',neg_(V_),by="press")+add(pick(r'bearing_\d+b'),'chassis',V_,by="press")},
 {"title":"String the camshaft","note":"Every cam is two halves with its number and an arrow marked by you. The hexagon only lets them sit at the right angles.\nEach cam's high side is one third of a flat, 20°, further round than the last. After three cams the same print repeats one flat on.\nBetween cams goes a spacer, a bearing in its bracket, or the bevel gear. See the order here.\nDrop a spare ball stud in every slot and roll it round. It should move freely with no rattle. Then put a drop of glue on the two end cams.","moves":shaft},
 {"title":"Build the drum","note":"The core only slides on the bolt as drawn. Pin or epoxy it to the bolt, and lock the bolt to the tray, or winding can leave slack.\nHook the flat spring's outer end into the drum and its inner end into the core.\nPawls turn freely on their screws. The lower two have light springs that push them out, the upper two have light springs that hold them in, with about 0.08 N·mm of twist. Under 0.05, gravity could swing them out.\nAs drawn, the drum has no hole for the cord. It needs one, with the knot behind a steel washer, clear of the spring.\nThe pawl screws bite only about 2 mm of plastic. They need steel behind them before they carry the weight.","moves":drumv},
 {"title":"Build the brakes","note":"Glue each disc's hub on straight. It must spin without wobble.\nMagnets snap together hard, so keep fingers clear. In each holder they must face each other pulling together. Glue them in and leave overnight.\nThen slide two holders over each disc.","moves":two(hub)+mags},
 {"title":"Build the gear arbors","note":"Set each gear on its rod at the height shown, then tighten its set screw.\nPut the thinnest smear of PTFE grease on the gear teeth. Keep it out of the bearings.","moves":[{"on":"arbor_a"}]+add('second_wheel','arbor_a',Zf)+add('grub_second','second_wheel',V_,by="screw")+two(gov1)+[{"on":"arbor_b"}]+add('cam_pinion','arbor_b',Zf,by="press")},
 {"title":"Fill the tray","note":"Tray on its back. Bearings and the drum's bolt first.\nThen the two discs, each still inside its two holders, the small camshaft gear with its block, and the other arbors. Everything drops in from the front.\nThe drum goes in without its lid, since one governor wheel turns between its two flanges. Then that wheel, then the lid and three screws. Wind ten turns of cord on.\nSpin each one. The discs must never touch a magnet.","moves":move+add(pick(r'standoff_\d'),'chassis',Zf)+add(pick(r'standoff_screw_\dl'),'chassis',BKD,by="screw")+add('arbor_b','chassis',Zf)+add('seat_bu','bevel_block',BKD,by="press")+add('bevel_block','chassis',Zf)+add(pick(r'block_screw_\d'),'chassis',BKD,by="screw")+add('bevel_arbor','arbor_b',Zf)+add('grub_bevel','bevel_arbor',V_,by="screw")+[x for s in '12' for x in add(f'arbor_h{s}','chassis',Zf)+[y for n in sorted(hold_) if n[7]==s for y in add([n+'_screw_a',n+'_screw_b'],n,Zf,by="screw")]]+add('arbor_a','chassis',Zf)+add('sleeve_p1','post',Zf)+add('great_wheel','post',Zf)+add('bearing_w2','great_wheel',Zf,by="press")+add('sleeve_p2','post',Zf)+add('drum','post',Zf)+add('arbor_g1','chassis',Zf)+add('arbor_g2','chassis',Zf)+add('drum_lid','drum',Zf)+add(pick(r'lid_screw_\d'),'drum_lid',Zf,by="screw")+add('sleeve_p3','post',Zf)},
 {"title":"Drop in the camshaft","note":"Lower it between the tray's sides so the bevel gears meet, then screw its four brackets from behind.\nTurn it by hand. Shift the bevel until you feel a trace of play all the way round.","moves":add('hex_bar','chassis',Zf)+add(pick(r'bracket_screw_\d+'),'chassis',BKD,by="screw")},
 {"title":"Close the movement","note":"Catch ring under the front plate, upper bearings in, plate on.\nThe thin nut only just touches, so the drum still turns freely.\nTurn the camshaft and listen. It should be silent, with no tight spot in 36 turns.","moves":[{"on":"front_plate"}]+add('catch_ring','front_plate',BKD)+add(pick(r'ring_screw_\d'),'front_plate',Zf,by="screw")+add(pick(r'seat_\w+u') and [n for n in pick(r'seat_\w+u') if n!='seat_bu'],'front_plate',Zf)+[{"on":"chassis"}]+add('front_plate','standoff_1',Zf)+add(pick(r'standoff_screw_\du'),'front_plate',Zf,by="screw")+add('post_nut','post',Zf,by="screw")},
 {"title":"Fit the slats from "+first,"note":"Start with slat 1 and go in order, so your hex key always has room.\nLower the ball into its cam's slot. Slide the rod in from "+dirv+" through both bearings and both clips. Turn the camshaft to help it line up.\nLeave a sliver of end play, 0.2 mm, then tighten both set screws.\nTo change one later, take off the ones after it first.","moves":slatfit},
 {"title":"Hang it on the wall","note":"Four 5 mm screws into studs or solid wall, or plugs rated for at least 60 kg in all. Their heads stand 9 mm off the wall. Drill the holes with the paper template.\nThe middle of the tray is "+f"{HC/1000:.2f}"+" m above the floor.\nTape the pads behind the keyholes. Two people lift the tray on and slide it down until it stops. It weighs about 7 kg without its weight.","moves":[{"on":"chassis","wall":"+y"}]+add(pick(r'wall_pad_\d'),'chassis',BKD,glue=True)+add(pick(r'wall_screw_\d'),'chassis',BKD)},
 {"title":"Tie on the weight","note":"Stop: as drawn, the weight has only a 1.6 mm blind hole, with nothing for a knot to sit behind. Don't hang it until its neck has a cross hole or a screwed-in steel eye.\nFirst hang 25 kg from the finished cord, both ends included, low over a pad.\nThen tie it so that it ends 40 mm above the floor when all the cord is out.\nRest the weight on a stool while you tie it, not in the air.\nKeep the floor under it clear. Children, pets and feet don't belong there. If the cord lets go, 5 kg falls.","moves":add('cord','drum' if 0 else 'chassis','-z')+add('weight','cord','-z')},
 {"title":"Wind it and set the pace","note":"Hold the weight by its sides, with hands and feet out from under it. Lift it slowly until it's just below the mirrors. The cord takes itself up. Lower it gently until the ratchet holds.\nNever let it drop, or lift it faster than the cord follows.\nTime one wave. For a faster one, slide all four magnet holders out by the same amount.\nHave someone qualified check the wall fixing, cord and catch before you leave it running.","show":["weight"]},
]
save('build_it',{"title":"Build it","about":"Test three slats, then make the rest","show":"build","format":FM,
 "buy":[{"name":"{material} filament, black","parts":["cam_half.part"],"note":"About 1 kg, for cams, clips, gears and holders","count":1},
  {"name":"Mirror composite sheet, 3 mm, silver front, about 1.2 × 0.6 m","parts":["slat.part"],"note":"A sign shop can cut the slats from the files. Gold film on the backs is optional: it warms the wall behind","count":1},
  {"name":"Stainless rod, 3 mm ground, 1 m","parts":["axle.part"],"note":"26 pieces of 215 mm and two of 47 mm","count":7},{"name":"Stainless rod, 4 mm ground, 250 mm","parts":["arbor.part"],"count":1},
  {"name":"Bright hex bar, 6 mm across flats, 1.1 m","parts":["hex_bar.part"],"note":"Straight within 0.5 mm. Check it by rolling","count":1},
  {"name":"Brake cleaner"},{"name":"Thin clock oil"},{"name":"Superglue, and two-part epoxy for the magnets"},{"name":"Six small tension springs, about 3 mm across"}],
 "tools":["3D printer","Hacksaw and file","Drill with 2.5 mm and 3 mm bits","M3 tap","Hex keys 1.5 to 4 mm","Luggage scale","Level"],"inputs":[],
 "before":[{"title":"Bench test three slats first","note":"Print six cam halves, three lever clips and three plain clips. Cut slats 12, 13 and 14, and 250 mm of hex bar. Any stiff board with eight bearing holes will do for a tray.\nTape a thread round a 50 mm drum on the hex bar and hang coins on it. A 5 g coin there pulls 1.2 N·mm.\nFind the least that turns it from rest at twelve places round.\n"+both("Pass: 0.6 N·mm (2.5 g) or less everywhere. Over 1.2 N·mm (5 g), stop and find out why.","Pass: 0.7 N·mm (3 g) or less everywhere. Over 1.4 N·mm (6 g), stop and find out why. Balance is the first thing to check.")},
  {"title":"Test the brakes and gears","note":"Build the movement without slats and hang a 5 kg bag of sand.\nPass: steady, silent, and slower than one wave in 90 seconds.\nThen take one governor's wheel off and try again. It must stay slow, about twice as fast."},
  {"title":"Drop test the catch","note":"Do this on a bench with a 5 kg bag of sand 200 mm over a soft pad, never with the brass.\nLift the large gear out of mesh and let the bag go. The catch must stop it within 50 mm, ten times running, with no cracks or bent screws.\nIf it doesn't, the pawls, their springs or the lid must change before the weight goes up."}],
 "making":[{"parts":["chassis.part"],"steps":[{"title":"Order the folded tray","note":"Send the file to a sheet metal service: 3 mm aluminium, two folds, powder coated matte black after tapping. Mask the bearing holes.","do":[{"tool":"laser_cutter"},{"tool":"press_brake"}]},{"title":"Tap the eight M3 holes","note":"These hold the magnet holders.","do":{"tool":"tap","on":"chassis.part.holder_taps"}},{"title":"Coat it","do":{"tool":"spray_gun","on":"all"}}]}]+([{"parts":["balance_block.part"],"steps":[{"title":"Saw, drill and tap two blocks","note":"From 12 × 6 mm bright steel bar. Drill 6.8 mm, then tap M8.","do":[{"tool":"hacksaw","on":"outline","in":"vise"},{"tool":"drill","on":"m8","in":"vise"},{"tool":"tap","on":"m8","in":"vise"}]}]}] if H else []),
 "steps":steps,"flexible":["cord","takeup_spring","magnet_1a_low","magnet_1a_high","magnet_1b_low","magnet_1b_high","magnet_2a_low","magnet_2a_high","magnet_2b_low","magnet_2b_high"]})
used=re.findall(r'"(?:add|on)": *(\[[^\]]*\]|"[^"]*")',json.dumps(steps)); u=set(re.findall(r'"(\w+)"',' '.join(used))); print('not in steps:',sorted(n for n in names if n not in u))
