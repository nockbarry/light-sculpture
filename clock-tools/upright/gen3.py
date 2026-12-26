import sys; sys.path.insert(0,"pylib")
import sys, json, os, re, math
from base import *
O='v/project/'; f=lambda x:('%.4f'%x).rstrip('0').rstrip('.') if abs(x)>5e-5 else '0'
mm=lambda x:f(x)+(' mm' if f(x)!='0' else ''); pt=lambda p:'['+', '.join(mm(x) for x in p)+']'; pts=lambda q:'['+', '.join(pt(p) for p in q)+']'
def part(n,title,mat,col,made,body,bed=None):
    if bed: body=body.rstrip()+f'\n  frame print_bed = place({bed}{"" if "origin" in bed else ", at: [0, 0]"})\n'
    for m in list(re.finditer(r'cut\((\w+), depth: ([\d.]+) mm, down: false\)',body)):
        p,d=m.group(1),float(m.group(2)); z=re.search(rf'sketch {p} on xy\((-?[\d.]+) mm\)',body)
        if z: body=body.replace(z.group(0),f'sketch {p} on xy({f(float(z.group(1))+d)} mm)')
        body=body.replace(m.group(0),f'cut({p}, depth: {f(d)} mm)')
    seat='' if 'frame seat ' in body else '  frame seat = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])\n'
    open(O+n+'.part.txt','w').write(f'partdown 3\npart "{title}" {{\n  material {mat}\n  color "{col}"\n  {made}\n{body.rstrip()}\n{seat}  frame flip = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])\n}}\n')
PR='made by print(walls: 3, infill: 25)'; PS='made by print(walls: 5, infill: 60)'; PG='"PETG"'
BLK='#1b1c1f'; GEAR='#26272a'; GOLD='#c99a3a'; ST_='"Steel" (density: 7850 kg/m3)'; SS='"304 stainless"'; BB='"52100 steel" (density: 7800 kg/m3)'; STC='#5a5e63'
VC=84.; HC=1580.; U0=-4*P; RD=18.85; RB_=18.5
A=(20.,VC-math.sqrt(49.2**2-400)); B=(0.,VC); D=(-26.30,22.41); GG=[(66.58,26.66),(32.28,-7.56)]; HH=[(93.34,-9.77),(19.39,-50.88)]; MAG=((66.,258.),(174.,324.)); WZ=(21.,27.)
ZF=43.9; FP=4.5                                        # front plate: underside and thickness, from the base's front
SEAT=102.4                                            # slat bearings' flange plane
# =============== slats. local: y along the slat, z toward the mirror, axle on y
RIBS='[5.5 mm, 8 mm]'
part('slat_core','Slat middle',PG,BLK,PR,f'''  // The same for all 26 slats. Prints flat, mirror side down. The lever carries the ball that rides in the cam.
  sketch plan on xy({CB} mm) {{ sheet = rect({f(SW)} mm, 220 mm) }}
  sheet = extrude(plan, 2 mm)
  sketch rib_plan on xy(0.5 mm) {{ ribs = rect(2.5 mm, 186 mm, center: [6.75 mm, 0]) + rect(2.5 mm, 186 mm, center: [-6.75 mm, 0]) }}
  ribs = extrude(rib_plan, 4.4 mm)
  sketch boss_plan on xz(-100.9 mm) {{ boss = rect(8.6 mm, 8.9 mm, center: [0, 0.45 mm], corner: 1.5 mm) }}
  top_boss = extrude(boss_plan, 14 mm)
  sketch low_plan on xz(101.3 mm) {{ boss = rect(8.6 mm, 8.9 mm, center: [0, 0.45 mm], corner: 1.5 mm) }}
  low_boss = extrude(low_plan, 14 mm, down: true)
  // Small noses, so the slat stands on its lower bearing's inner ring and touches nothing else.
  sketch nose_plan on xz(-101.3 mm) {{ nose = circle(r: 2.3 mm) }}
  top_nose = extrude(nose_plan, 1 mm)
  sketch low_nose_plan on xz(101.7 mm) {{ nose = circle(r: 2.3 mm) }}
  low_nose = extrude(low_nose_plan, 1 mm, down: true)
  sketch web_plan on xy(-1 mm) {{ webs = rect(12 mm, 13 mm, center: [0, 87 mm]) + rect(12 mm, 6 mm, center: [0, -90 mm]) }}
  webs = extrude(web_plan, 6 mm)
  sketch lever_plan on xy(-10 mm) {{ lever = rect(9 mm, 12 mm, center: [0, {VC} mm], corner: 1 mm) }}
  lever = extrude(lever_plan, 15 mm)
  frame top_end = place(origin: [0, 101.3 mm, 0], z: [0, 1, 0], x: [1, 0, 0])
  frame low_end = place(origin: [0, -101.7 mm, 0], z: [0, -1, 0], x: [1, 0, 0])
  top_pin = hole(top_end, at: [0, 0], d: 3 mm, depth: 9.1 mm)
  low_pin = hole(low_end, at: [0, 0], d: 3 mm, depth: 9.1 mm)
  frame below = place(origin: [0, {VC} mm, -10 mm], z: [0, 0, -1], x: [1, 0, 0])
  stud_hole = hole(below, at: [0, 0], d: 2.6 mm, depth: 9 mm)
  frame pivot = place(origin: [0, 0, 0], z: [0, -1, 0], x: [1, 0, 0])
'''.replace('extrude(boss_plan, 14 mm)','extrude(boss_plan, 14 mm)'),'sheet.top')
def tip(n,t,ribs): part(n,t,PG,GOLD,PR,f'''  param near = 40 mm in 7..260 mm "Long edge or short edge, left"
  param far = 40 mm in 7..260 mm "Right"
{"  param rib = 30 mm in 16..260 mm 'Ribs end'".replace("'",'"') if ribs else ""}
  // Glued to the slat's middle by its splice plate. Gold on purpose: it warms the wall behind.
  sketch plan on xy({CB} mm) {{ sheet = polygon([[{mm(-SW/2)}, 0], [{mm(SW/2)}, 0], [{mm(SW/2)}, far], [{mm(-SW/2)}, near]]) }}
  sheet = extrude(plan, 2 mm)
'''+('''  sketch rib_plan on xy(0.5 mm) { ribs = rect(2.5 mm, rib - 15.5 mm, center: [6.75 mm, (rib + 15.5 mm) / 2]) + rect(2.5 mm, rib - 15.5 mm, center: [-6.75 mm, (rib + 15.5 mm) / 2]) }
  ribs = extrude(rib_plan, 4.4 mm)
''' if ribs else ''),'sheet.top')
tip('slat_tip','Slat tip',True); tip('slat_stub','Short slat tip',False)
part('splice','Splice plate',PG,BLK,PR,f'''  // Bridges the joint behind the mirror. The slot leaves room for the slat's bearing.
  sketch plan on xy(2 mm) {{ plate = rect(24 mm, 31 mm, center: [0, -0.5 mm], corner: 1.5 mm) - rect(10 mm, 16.8 mm, center: [0, -7.6 mm]) - rect(3 mm, 4 mm, center: [6.75 mm, -17 mm]) - rect(3 mm, 4 mm, center: [-6.75 mm, -17 mm]) }}
  plate = extrude(plan, {f(CB-2)} mm)
'''.replace('rect(24 mm, 31 mm, center: [0, -0.5 mm], corner: 1.5 mm)','rect(24 mm, 31 mm, center: [0, -0.5 mm])').replace(' - rect(3 mm, 4 mm, center: [6.75 mm, -17 mm]) - rect(3 mm, 4 mm, center: [-6.75 mm, -17 mm])',''),'plate.bottom')
OUTL='polygon([[-wide / 2, lo_a], [wide / 2, lo_b], [wide / 2, hi_b], [-wide / 2, hi_a]])'
PAR=f'''  param lo_a = -130 mm in -500..0 mm "Low end, near edge"
  param lo_b = -130 mm in -500..0 mm "Low end, far edge"
  param hi_a = 130 mm in 0..500 mm "Top end, near edge"
  param hi_b = 130 mm in 0..500 mm "Top end, far edge"
'''
part('mirror','Mirror strip','"Polystyrene mirror sheet" (density: 1050 kg/m3)','#dfe6ea','made by cut',PAR+f'''  param wide = {f(SW)} mm in 30..36 mm "Width"
  // One unbroken strip per slat. Score it with a knife along the glued-up backing, then snap it.
  sketch plan on xy({CB+2.2} mm) {{ sheet = {OUTL} }}
  sheet = extrude(plan, 1 mm)
''')
part('tape','Mirror tape','"Acrylic tape" (density: 1000 kg/m3)','#c9ced3','bought','  designation ""\n'+PAR+f'''  param wide = 30 mm in 20..36 mm "Width"
  sketch plan on xy({CB+2} mm) {{ film = {OUTL} }}
  film = extrude(plan, 0.2 mm)
''')
part('ball_stud','Ball stud',ST_,'#c9ced3','bought',f'''  designation "Steel ball stud, 5.8 mm ball, M3 × 8 mm thread, ball centre 5 mm above the shoulder (RC car part)"
  sketch half on xz {{ half = path([0, {-D_-2.9:.2f} mm], arc([1.4 mm, {-D_+math.sqrt(2.9**2-1.4**2):.4f} mm], through: [2.9 mm, {-D_:.2f} mm]), line([1.4 mm, -2.2 mm]), line([0, -2.2 mm])) }}
  stud = revolve(half, axis: y)
''')
part('pin','Dowel pin',SS,'#b9bec3','bought','''  param d = 3 mm in 3..4 mm "Across"
  param length = 12 mm in 8..60 mm "Length"
  designation "Dowel pin, {d:mm} × {length:mm} mm, stainless"
  sketch plan on xy { rod = circle(d: d) }
  rod = extrude(plan, length)
''')
def bearing(n,des,di,do,w,df=0,wf=0):
    part(n,'Flanged bearing' if df else 'Ball bearing',BB,'#b9bec3','bought',f'''  designation "{des}"
  sketch plan on xy {{ ring = circle(d: {do} mm) - circle(d: {di} mm) }}
  ring = extrude(plan, {f(w-wf)} mm)
'''+(f'''  sketch flange_plan on xy(-{wf} mm) {{ flange = circle(d: {df} mm) - circle(d: {di} mm) }}
  flange = extrude(flange_plan, {wf} mm)
''' if df else ''))
bearing('bearing_3','MF63ZZ flanged ball bearing, 3 × 6 × 2.5 mm',3,6,2.5,7.2,.6); bearing('bearing_4','MR84ZZ ball bearing, 4 × 8 × 3 mm',4,8,3)
bearing('bearing_5','MR105ZZ ball bearing, 5 × 10 × 4 mm',5,10,4); bearing('bearing_12','6701ZZ ball bearing, 12 × 18 × 4 mm',12,18,4)
# =============== frame
part('rail','Aluminium rail','"6063 aluminium" (density: 2700 kg/m3)',BLK,'bought','''  designation "2020 aluminium extrusion, slot 6, black anodised, 1000 mm"
  // x is along the rail. Bought at this length and not cut.
  sketch plan on yz(-500 mm) { bar = rect(20 mm, 20 mm, corner: 1 mm) - circle(d: 4.2 mm) - spin(rect(4 mm, 6.2 mm, center: [8.3 mm, 0]) + polygon([[8.2 mm, -5.5 mm], [8.2 mm, 5.5 mm], [6.6 mm, 5.5 mm], [4 mm, 2.8 mm], [4 mm, -2.8 mm], [6.6 mm, -5.5 mm]]), count: 4) }
  bar = extrude(plan, 1000 mm)
''')
part('t_nut','T-nut',ST_,'#8f959b','bought','''  designation "Roll-in T-nut for 2020 slot 6, M4"
  // z = 0 is the rail's face. It sits inside the slot.
  sketch plan on xy(-3.4 mm) { nut = rect(10 mm, 5.8 mm) - circle(d: 4 mm) }
  nut = extrude(plan, 1.5 mm)
  sketch wide_plan on xy(-1.9 mm) { nut = rect(10 mm, 5.8 mm) - circle(d: 4 mm) }
  neck = extrude(wide_plan, 1.5 mm)
''')
def comb(n,t,k,scr):
    x0=lambda i:(i-(k-1)/2)*P; half=k*P/2-9.2; posts=' + '.join(f'rect(8.6 mm, 28.4 mm, center: {pt((x0(i),18.8))}) + circle(r: 4.3 mm, center: {pt((x0(i),33))})' for i in range(k)); seats=' - '.join(f'circle(d: 6.04 mm, center: {pt((x0(i),33))}) - polygon({pts([(x0(i)-2.72,33),(x0(i)+2.72,33),(x0(i)+3.6,38),(x0(i)-3.6,38)])})' for i in range(k))
    part(n,t,PG,BLK,'made by print(walls: 4, infill: 40)',f'''  // Holds {k} slats. z = 0 is the rail's front and y = 0 the rail's middle. Each slat's bearing clicks into the open ring on a post.
  sketch foot_plan on xz(-7 mm) {{ foot = rect({f(2*half)} mm, 5 mm, center: [0, 2.5 mm]) }}
  foot = extrude(foot_plan, 16 mm)
  sketch key_plan on xy(-1 mm) {{ keys = {' + '.join(f'rect(8 mm, 5.8 mm, center: {pt((x,0))})' for x in [x0(i) for i in range(k) if k==2 or i in(0,k-1)])} }}
  keys = extrude(key_plan, 1.5 mm)
  sketch post_plan on xz(7 mm) {{ posts = {posts} - {seats} }}
  posts = extrude(post_plan, 7 mm, down: true)
  foot_holes = hole(foot.near([0, 0, 5 mm]), at: {pts([(s*P,0) for s in scr])}, d: 4.4 mm)
'''.replace('xz(-7 mm) { foot','xz(-9 mm) { foot'),'origin: [0, -7 mm, 0], z: [0, -1, 0], x: [1, 0, 0]')
comb('comb_6','Slat holder for six',6,(-2,2)); comb('comb_2','Slat holder for two',2,(0,))
# arm: profile in (v, z), printed flat. origin: rail middle line, z = 0 the rail's front
ra=-(109.4-VC); rz=ZC-29.
def arm(n,t_,s):
    X=lambda a,b: f(min(s*a,s*b)); k=lambda y,z:f'[{mm(y)}, {mm(z)}]'
    part(n,t_,PG,BLK,'made by print(walls: 4, infill: 60)',f"""  // Carries one camshaft bearing. y = 0 is the rail's middle, z = 0 the rail's front, x runs along the camshaft.
  sketch foot_plan on yz(-8.4 mm) {{ foot = rect(18 mm, 5 mm, center: [0, 2.5 mm]) }}
  foot = extrude(foot_plan, 16.8 mm)
  sketch ring_plan on yz({X(-8.4,-1.4)} mm) {{ ring = circle(r: 11.4 mm, center: {pt((ra,rz))}) + polygon([{pt((ra,rz+11.2))}, {pt((ra+13,rz+9))}, [-6 mm, 5 mm], [-6 mm, 0], [-10.3 mm, 0], [-10.3 mm, {mm(-4)}], {pt((ra+4,rz-10))}]) }}
  ring = extrude(ring_plan, 7 mm)
  sketch seat_plan on yz({X(-6.9,-1.3)} mm) {{ seat = circle(d: 18.05 mm, center: {pt((ra,rz))}) }}
  seat_bore = cut(seat_plan, depth: 5.6 mm, down: false)
  frame bore_end = place(origin: {pt((s*-1.4,ra,rz))}, z: [{s}, 0, 0], x: [0, 1, 0])
  through = hole(bore_end, at: [0, 0], d: 14.6 mm)
  frame foot_top = place(origin: [0, 0, 5 mm], z: [0, 0, 1], x: [1, 0, 0])
  foot_hole = hole(foot_top, at: [[{f(s*3.4)} mm, 0]], d: 4.4 mm)
  frame ring_seat = place(origin: {pt((s*-6.9,ra,rz))}, z: [{s}, 0, 0], x: [0, 1, 0])
""".replace('cut(seat_plan, depth: 5.6 mm, down: false)','cut(seat_plan, depth: 5.6 mm)').replace(f'on yz({X(-6.9,-1.3)} mm) {{ seat',f'on yz({f(max(s*-6.9,s*-1.3))} mm) {{ seat'),f'origin: [{f(s*-8.4)} mm, 0, 0], z: [{-s}, 0, 0], x: [0, 1, 0]')
arm('arm','Camshaft arm',1); arm('arm_right','Camshaft arm, right',-1)
KEYH=lambda x,y,up=1:(f'circle(d: 10.6 mm, center: {pt((x,y-9*up))}) + slot(from: {pt((x,y-9*up))}, to: {pt((x,y))}, width: 5.6 mm)', f'slot(from: {pt((x,y-9*up))}, to: {pt((x,y))}, width: 10.6 mm)')
k1="circle(d: 10.6 mm, center: [0, -22 mm]) + slot(from: [0, -31 mm], to: [0, -13 mm], width: 5.6 mm)"; k2="slot(from: [0, -31 mm], to: [0, -13 mm], width: 10.6 mm)"
part('foot','Wall foot',PG,BLK,'made by print(walls: 4, infill: 50)',f'''  // Sits behind a rail end. Origin: the rail's middle line, z = 0 at the wall. The keyhole hangs on a wall screw.
  sketch plan on xy {{ block = rect(24 mm, 54 mm, center: [0, -18 mm], corner: 3 mm) }}
  block = extrude(plan, 9 mm)
  sketch slot_plan on xy {{ key = {k1} }}
  key = cut(slot_plan, depth: 4.2 mm, down: false)
  sketch head_plan on xy(4 mm) {{ key = {k2} }}
  head_room = cut(head_plan, depth: 4 mm, down: false)
  sketch screw_plan on xy(0 mm) {{ round = circle(d: 8.4 mm) }}
  head_pocket = cut(screw_plan, depth: 4 mm, down: false)
  sketch shank_plan on xy(3.5 mm) {{ round = circle(d: 4.4 mm) }}
  shank_hole = cut(shank_plan, depth: 6 mm, down: false)
'''.replace('sketch slot_plan on xy {','sketch slot_plan on xy(0 mm) {'),'block.bottom')
# =============== cams on a round 6 mm rod. local z along the shaft, local x is the high side
CR=14.; CH=10.6; HW=2.97/math.cos(rad(BETA)); TB=math.tan(rad(BETA)); GAP=P-2*CH; BORE='circle(d: 6.1 mm)'
DD=lambda r,c:f'(circle(r: {r} mm) - rect(10 mm, 20 mm, center: [{f(c+5)} mm, 0]))'
part('cam_half','Cam half',PG,BLK,'made by print(walls: 4, infill: 40)',f'''  // All 52 are the same. Two face each other, and the slanted slot between them carries one slat's ball, pushing it both ways.
  // The flat-sided pocket takes a spacer, which can only go in one way. That sets the 20 degree steps.
  sketch plan on xy({-CH} mm) {{ disc = circle(r: {CR} mm) - {BORE} }}
  disc = extrude(plan, {f(CH+CR*TB+1)} mm)
  sketch slope_plan on xz(20 mm) {{ above = polygon([[-20 mm, {mm(-20*TB-HW)}], [20 mm, {mm(20*TB-HW)}], [20 mm, 30 mm], [-20 mm, 30 mm]]) }}
  slope = cut(slope_plan, depth: 40 mm, down: false)
  sketch hub_plan on xy({-CH} mm) {{ hub = circle(r: 5.6 mm) - {BORE} }}
  hub = extrude(hub_plan, {f(CH+6*TB)} mm)
  sketch mid_plan on xz(20 mm) {{ above = polygon([[-20 mm, {mm(-20*TB)}], [20 mm, {mm(20*TB)}], [20 mm, 30 mm], [-20 mm, 30 mm]]) }}
  mid = cut(mid_plan, depth: 40 mm, down: false)
  sketch key_plan on xy({-CH} mm) {{ key = {DD(6.1,4.75)} }}
  key = cut(key_plan, depth: 2.6 mm, down: false)
  frame side = place(origin: [{CR} mm, 0, -5.4 mm], z: [1, 0, 0], x: [0, 1, 0])
  screw_hole = hole(side, at: [0, 0], d: 3.3 mm, depth: {CR-3} mm)
  sketch nut_plan on xy({-CH} mm) {{ slot = rect(2.6 mm, 5.7 mm, center: [9.3 mm, 0]) }}
  nut_slot = cut(nut_plan, depth: 8.6 mm, down: false)
  frame lock = place(origin: [3.05 mm, 0, -5.4 mm], z: [1, 0, 0], x: [0, 1, 0])
  frame nut_seat = place(origin: [8.1 mm, 0, -5.4 mm], z: [1, 0, 0], x: [0, 0, 1])
  frame turned = place(origin: [0, 0, 0], z: [0, 0, -1], x: [-1, 0, 0])
''','origin: [0, 0, -10.6 mm], z: [0, 0, -1], x: [1, 0, 0]')
part('cam_rod','Camshaft rod',SS,'#b9bec3','bought','''  designation "Ground stainless shaft, 6 mm h6, 1000 mm"
  sketch plan on xy(-500 mm) { rod = circle(d: 6 mm) }
  rod = extrude(plan, 1000 mm)
''')
ins=2.4; hl=GAP/2+ins
part('spacer','Index spacer',PG,BLK,'made by print(walls: 4, infill: 100)',f'''  // Fits a cam at each end. Its two flats are 160 degrees apart, which turns the next cam 20 degrees on.
  sketch low_plan on xy({f(-hl)} mm) {{ low = {DD(5.95,4.66)} - {BORE} }}
  low = extrude(low_plan, {f(hl)} mm)
  sketch high_plan on xy(0 mm) {{ high = turn({DD(5.95,4.66)}, -160 deg) - {BORE} }}
  high = extrude(high_plan, {f(hl)} mm)
  sketch collar_plan on xy(-2.7 mm) {{ collar = circle(r: 7 mm) - {BORE} }}
  collar = extrude(collar_plan, 5.4 mm)
''','low.bottom')
BEV='''  sketch small on xy(4.9 mm) { teeth = gear(14, module: 0.7 mm, cone: 45 deg, backlash: 0.28 mm) }
  sketch large on xy(7 mm) { teeth = gear(14, module: 1 mm, cone: 45 deg, backlash: 0.4 mm) }
  teeth = loft([small, large])
'''
part('bevel_spacer','Camshaft bevel',PG,GEAR,'made by print(walls: 5, infill: 100, layer: 0.12 mm)',f'''  // The spacer for the one gap that carries the drive. Same flats as the others. Its cone's tip is at the origin.
{BEV}  sketch sleeve_plan on xy(-9 mm) {{ sleeve = circle(r: 4.15 mm) }}
  sleeve = extrude(sleeve_plan, 18.2 mm)
  sketch high_plan on xy(8.8 mm) {{ high = turn({DD(5.95,4.66)}, -160 deg) }}
  high = extrude(high_plan, {f(hl-8.8)} mm)
  sketch low_plan on xy({f(-hl)} mm) {{ low = {DD(5.95,4.66)} }}
  low = extrude(low_plan, {f(hl-8.6)} mm)
  sketch bore_plan on high.top {{ bore = {BORE} }}
  bore = cut(bore_plan)
''','low.bottom')
# =============== movement. z = 0 is the base's front, 9 mm from the wall
AP=26.2                                               # bevel cone tip above the base = ZC - 9
assert abs(AP-(ZC-9))<1e-6
part('bevel_gear','Camshaft pinion and bevel',PG,GEAR,'made by print(walls: 5, infill: 100, layer: 0.12 mm)',f'''  param twist = 0 deg in -30..30 deg "Bevel turned against the teeth below"
  // One print. 14 teeth below, a 45 degree bevel on top. It turns on a fixed pin, on two bearings inside.
  sketch spur_plan on xy(0.6 mm) {{ teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }}
  spur = extrude(spur_plan, 3.8 mm)
  sketch neck_plan on xy(4.4 mm) {{ neck = circle(r: 5.7 mm) }}
  neck = extrude(neck_plan, {f(AP-7-4.4)} mm)
  sketch large on xy({f(AP-7)} mm) {{ teeth = turn(gear(14, module: 1 mm, cone: 45 deg, backlash: 0.4 mm), twist) }}
  sketch small on xy({f(AP-4.9)} mm) {{ teeth = turn(gear(14, module: 0.7 mm, cone: 45 deg, backlash: 0.28 mm), twist) }}
  bevel = loft([large, small])
  bearing_bore = hole(spur.bottom, at: [0, 0], d: 8.04 mm, depth: 6 mm)
  pin_room = hole(spur.bottom, at: [0, 0], d: 4.8 mm, depth: 12.4 mm)
''','spur.bottom')
part('second_wheel','Second wheel and pinion',PG,GEAR,PS,f'''  // One print: 84 teeth below, 14 above, so nothing between them can slip.
  sketch wheel_plan on xy(0.6 mm) {{ teeth = gear(84, module: 1 mm, backlash: 0.2 mm) - spin(circle(d: 15 mm, center: [26 mm, 0]), count: 6) }}
  wheel = extrude(wheel_plan, 3.8 mm)
  sketch pinion_plan on xy(4.4 mm) {{ teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }}
  pinion = extrude(pinion_plan, 9.6 mm)
  sketch neck_plan on xy(14 mm) {{ neck = circle(r: 5.2 mm) }}
  neck = extrude(neck_plan, 29 mm)
  sketch top_plan on xy(43 mm) {{ nose = circle(r: 2.9 mm) }}
  top_nose = extrude(top_plan, 0.75 mm)
  sketch bore_plan on top_nose.top {{ bore = circle(d: 4 mm) }}
  bore = cut(bore_plan)
  // Clears the bearing's outer ring.
  sketch relief_plan on xy(0.5 mm) {{ relief = circle(r: 4.7 mm) - circle(r: 2.9 mm) }}
  relief = cut(relief_plan, depth: 0.6 mm, down: false)
''','wheel.bottom')
part('governor','Governor wheel and pinion',PG,GEAR,PS,'''  param rise = 21 mm in 15..36 mm "Height of its wheel"
  // One print, wheel side down on the bed: 78 teeth above, 12 below.
  sketch nose_plan on xy(0.15 mm) { nose = circle(r: 2.9 mm) }
  nose = extrude(nose_plan, 0.6 mm)
  sketch pinion_plan on xy(0.6 mm) { teeth = gear(12, module: 1 mm, backlash: 0.2 mm) }
  pinion = extrude(pinion_plan, 3.8 mm)
  sketch neck_plan on xy(4.4 mm) { neck = circle(r: 4 mm) }
  neck = extrude(neck_plan, rise - 4.4 mm)
  sketch wheel_plan on xy(rise) { teeth = gear(78, module: 1 mm, backlash: 0.2 mm) - spin(circle(d: 16 mm, center: [23.5 mm, 0]), count: 6) }
  wheel = extrude(wheel_plan, 4 mm)
  sketch bore_plan on wheel.top { bore = circle(d: 4 mm) }
  bore = cut(bore_plan)
''','wheel.top')
part('disc','Brake disc','"6061 aluminium" (density: 2700 kg/m3)','#b9bec3','bought','''  designation "Aluminium disc blank, 80 mm across, 3 mm thick"
  // Plain, no holes. Magnets drag on it without touching. z = 0 is its underside.
  sketch plan on xy { disc = circle(d: 80 mm) }
  disc = extrude(plan, 3 mm)
''')
part('disc_hub','Brake hub and pinion',PG,GEAR,PS,'''  param rise = 9.55 mm in 6..24 mm "Pinion above the disc"
  // Glued to the disc's top, on centre. z = 0 is the disc's top.
  sketch flange_plan on xy { flange = circle(r: 12 mm) }
  flange = extrude(flange_plan, 2.5 mm)
  sketch neck_plan on xy(2.5 mm) { neck = circle(r: 6.8 mm) }
  neck = extrude(neck_plan, rise - 2.5 mm)
  sketch plan on xy(rise) { teeth = gear(12, module: 1 mm, backlash: 0.2 mm) }
  teeth = extrude(plan, 6 mm)
  frame top_end = place(origin: [0, 0, rise + 6 mm], z: [0, 0, 1], x: [1, 0, 0])
  bore = hole(top_end, at: [0, 0], d: 4 mm, depth: rise + 6 mm - 4.1 mm)
''','flange.bottom')
part('disc_foot','Brake hub, lower',PG,GEAR,PS,'''  // Glued to the disc's underside. z = 0 is the base's front.
  sketch flange_plan on xy(6.75 mm) { flange = circle(r: 12 mm) }
  flange = extrude(flange_plan, 2.5 mm)
  sketch boss_plan on xy(0.6 mm) { boss = circle(r: 4.5 mm) }
  boss = extrude(boss_plan, 6.3 mm)
  sketch nose_plan on xy(0.15 mm) { nose = circle(r: 2.9 mm) }
  nose = extrude(nose_plan, 0.6 mm)
  bore = hole(nose.bottom, at: [0, 0], d: 4 mm, depth: 8.35 mm)
''','flange.top')
part('magnet','Disc magnet','"Neodymium N42" (density: 7500 kg/m3)','#6d7176','bought','''  designation "Neodymium disc magnet, 25 × 5 mm, N42"
  sketch plan on xy { disc = circle(d: 25 mm) }
  disc = extrude(plan, 5 mm)
''')
RM=27.; TABX=43.
part('magnet_holder','Magnet holder',PG,BLK,'made by print(walls: 5, infill: 60)',f'''  // Origin on the disc's axis. Two magnets face each other across the disc. Slide it out for a faster wave; the slots keep most of the brake in.
  // Prints standing on its outer end, so the jaws need no supports.
  sketch base_plan on xy {{ base = rect(20.5 mm, 29 mm, center: [37.75 mm, 0]) + circle(r: 14.2 mm, center: [{RM} mm, 0]) + rect(10 mm, 46 mm, center: [43 mm, 0]) - slot(from: [41 mm, 19 mm], to: [45 mm, 19 mm], width: 3.4 mm) - slot(from: [41 mm, -19 mm], to: [45 mm, -19 mm], width: 3.4 mm) }}
  base = extrude(base_plan, 3 mm)
  sketch lower_plan on xy(2.5 mm) {{ ring = rect(20.5 mm, 29 mm, center: [37.75 mm, 0]) + circle(r: 14.2 mm, center: [{RM} mm, 0]) }}
  lower = extrude(lower_plan, 4.5 mm)
  sketch back_plan on xy(2.5 mm) {{ back = rect(6 mm, 29 mm, center: [45 mm, 0]) }}
  back = extrude(back_plan, 17.5 mm)
  sketch upper_plan on xy(14.5 mm) {{ arm = rect(20.5 mm, 29 mm, center: [37.75 mm, 0]) + circle(r: 14.2 mm, center: [{RM} mm, 0]) }}
  upper = extrude(upper_plan, 5.5 mm)
  sketch low_pocket_plan on xy(3.25 mm) {{ pocket = circle(d: 25.2 mm, center: [{RM} mm, 0]) }}
  low_pocket = cut(low_pocket_plan, depth: 6 mm, down: false)
  sketch high_pocket_plan on xy(12.5 mm) {{ pocket = circle(d: 25.2 mm, center: [{RM} mm, 0]) }}
  high_pocket = cut(high_pocket_plan, depth: 5.75 mm, down: false)
  frame low = place(origin: [{RM} mm, 0, 3.25 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame high = place(origin: [{RM} mm, 0, 13.25 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame screw_a = place(origin: [{TABX} mm, 19 mm, 3 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame screw_b = place(origin: [{TABX} mm, -19 mm, 3 mm], z: [0, 0, 1], x: [1, 0, 0])
''','origin: [48 mm, 0, 0], z: [1, 0, 0], x: [0, 1, 0]')
# ---- drum
NT=20; ro,ri=31.,28.; ring=[]
for k in range(NT): a0=k*18; ring+=[(ri*math.cos(rad(a0)),ri*math.sin(rad(a0))),(ro*math.cos(rad(a0+18)),ro*math.sin(rad(a0+18)))]
RING=pts(ring); PV=15.5; PEGR=(4.6,-12.6); PEGC=((1.5,10.6),(-2.5,8.2))
part('great_wheel','Great wheel and ratchet',PG,GEAR,'made by print(walls: 6, infill: 60)',f'''  // Turns on the drum's own hub, which it only does while you wind. The drum's pawls push the teeth inside its rim.
  sketch wheel_plan on xy(5.2 mm) {{ teeth = gear(84, module: 1 mm, backlash: 0.2 mm) }}
  wheel = extrude(wheel_plan, 8.2 mm)
  sketch room_plan on xy(7 mm) {{ room = polygon({RING}) - circle(r: 10.8 mm) }}
  room = cut(room_plan, depth: 7 mm, down: false)
  sketch under_plan on xy(5 mm) {{ under = circle(r: 10.6 mm) }}
  under = cut(under_plan, depth: 1.45 mm, down: false)
  sketch bore_plan on xy(5 mm) {{ bore = circle(r: 8.15 mm) }}
  bore = cut(bore_plan, depth: 9 mm, down: false)
''','wheel.bottom')
part('drum','Cord drum',PG,BLK,'made by print(walls: 6, infill: 60)',f'''  // One layer of cord. The hub below carries the great wheel, and the room above holds the take-up spring.
  sketch hub_plan on xy(6.35 mm) {{ hub = circle(r: 8 mm) }}
  hub = extrude(hub_plan, 7.3 mm)
  sketch floor_plan on xy(13.5 mm) {{ flange = circle(r: 22.5 mm) }}
  flange = extrude(floor_plan, 2.5 mm)
  sketch barrel_plan on xy(16 mm) {{ barrel = circle(r: {RB_} mm) }}
  barrel = extrude(barrel_plan, 20.5 mm)
  sketch room_plan on barrel.top {{ room = circle(r: 13 mm) }}
  spring_room = cut(room_plan, depth: 20 mm)
  sketch core_plan on xy(6 mm) {{ room = circle(r: 5.02 mm) }}
  bearing_seat = cut(core_plan, depth: 5 mm, down: false)
  sketch core_room_plan on xy(10.85 mm) {{ room = circle(r: 6.4 mm) }}
  core_room = cut(core_room_plan, depth: 6 mm, down: false)
  // The take-up spring's outer end hooks into this slit.
  sketch slit_plan on barrel.top {{ slit = turn(rect(4 mm, 0.8 mm, center: [14 mm, 0]), 225 deg) }}
  slit = cut(slit_plan, depth: 10 mm)
  bolt_holes = hole(barrel.top, at: {pts([(PV,0),(-PV,0),(0,PV),(0,-PV)])}, d: 3.3 mm)
  sketch nuts_plan on xy(13.4 mm) {{ nuts = ngon(6, across: 5.7 mm, center: [0, {PV} mm]) + ngon(6, across: 5.7 mm, center: [0, {-PV} mm]) }}
  nut_pockets = cut(nuts_plan, depth: 2.5 mm, down: false)
  // Pegs for the ratchet springs.
  sketch peg_plan on xy(10 mm) {{ pegs = circle(r: 1.2 mm, center: [{PEGR[0]} mm, {PEGR[1]} mm]) + circle(r: 1.2 mm, center: [{-PEGR[0]} mm, {-PEGR[1]} mm]) }}
  pegs = extrude(peg_plan, 4 mm)
  // A shallow groove lays the cord in one even layer.
  groove = thread(barrel.sides, pitch: 1.75 mm, length: 19 mm, from: barrel.top, depth: 0.5 mm, angle: 100 deg)
  // The cord goes in through this hole. Its knot sits behind a steel washer on the flat inside, clear of the spring.
  frame cord_side = place(origin: {pt((20*math.cos(rad(45)),20*math.sin(rad(45)),17.7))}, z: {'['+f(math.cos(rad(45)))+', '+f(math.sin(rad(45)))+', 0]'}, x: [0, 0, 1])
  cord_hole = hole(cord_side, at: [0, 0], d: 2 mm, depth: 9 mm)
  sketch flat_plan on xy(16.6 mm) {{ flat = turn(rect(3 mm, 8 mm, center: [12.4 mm, 0]), 45 deg) }}
  washer_flat = cut(flat_plan, depth: 9 mm, down: false)
  frame washer_seat = place(origin: {pt((13.9*math.cos(rad(45)),13.9*math.sin(rad(45)),20.1))}, z: {'['+f(-math.cos(rad(45)))+', '+f(-math.sin(rad(45)))+', 0]'}, x: [0, 0, 1])
''','barrel.top')
cr=lambda x,y,a:(x*math.cos(rad(a))-y*math.sin(rad(a)),x*math.sin(rad(a))+y*math.cos(rad(a)))
part('drum_lid','Drum lid',PG,BLK,'made by print(walls: 6, infill: 60)',f'''  // Prints flat, pegs up. The pegs take the catch springs; the second pair is there to set how easily the catch lets go.
  sketch plan on xy(36.5 mm) {{ flange = circle(r: 22.5 mm) }}
  flange = extrude(plan, 3 mm)
  sketch peg_plan on xy(39 mm) {{ pegs = {' + '.join(f'circle(r: 1.1 mm, center: {pt(cr(*q,a))})' for a in(90,270) for q in PEGC)} }}
  pegs = extrude(peg_plan, 4 mm)
  frame top_face = place(origin: [0, 0, 39.5 mm], z: [0, 0, 1], x: [1, 0, 0])
  bearing_bore = hole(top_face, at: [0, 0], d: 10.04 mm)
  bolt_holes = hole(top_face, at: {pts([(PV,0),(-PV,0),(0,PV),(0,-PV)])}, d: 3.3 mm)
  sketch nuts_plan on xy(37.1 mm) {{ nuts = ngon(6, across: 5.7 mm, center: [{PV} mm, 0]) + ngon(6, across: 5.7 mm, center: [{-PV} mm, 0]) }}
  nut_pockets = cut(nuts_plan, depth: 3 mm, down: false)
''','flange.bottom')
al=48.5; T1=(ro-.35)*math.cos(rad(al))-PV,(ro-.35)*math.sin(rad(al)); T2=27.3*math.cos(rad(al+.4))-PV,27.3*math.sin(rad(al+.4))
PAW=[T1,T2,(-2.6,15.),(-4.3,4.),(-4.3,-1.),(-3.2,-4.6),(-2.6,-9.),(1.6,-9.),(3.6,-4.),(4.6,1.5),(7.9,10.5),(7.7,16.2)]
part('pawl','Pawl',PG,GEAR,'made by print(walls: 6, infill: 100)',f'''  // All four are the same. It swings on a steel sleeve. The ratchet's pair is pulled out by springs on the tail.
  // The catch's pair is held in by springs, and has a steel nut in its pocket so it flies out sooner.
  sketch plan on xy {{ arm = polygon({pts(PAW)}) }}
  arm = extrude(plan, 3.7 mm)
  pivot = hole(arm.top, at: [0, 0], d: 5.1 mm)
  sketch pocket_plan on xy(0.5 mm) {{ pocket = ngon(6, across: 7.05 mm, center: [2.6 mm, 11.6 mm]) }}
  pocket = cut(pocket_plan, depth: 4 mm, down: false)
  tail_hole = hole(arm.top, at: [-0.6 mm, -7.4 mm], d: 1.3 mm)
  nose_hole = hole(arm.top, at: [-2.8 mm, 3.6 mm], d: 1.2 mm)
  frame nut_seat = place(origin: [2.6 mm, 11.6 mm, 0.5 mm], z: [0, 0, 1], x: [1, 0, 0])
''','arm.bottom')
part('spring_core','Spring core',PG,BLK,'made by print(walls: 4, infill: 100)','''  // Its hexagon sits over the locked nut on the post, so it can't turn. The spring's inner end hooks into the slit.
  sketch plan on xy(10.95 mm) { ring = circle(r: 5.95 mm) - circle(d: 5.1 mm) }
  ring = extrude(plan, 25.1 mm)
  sketch nose_plan on xy(36 mm) { ring = circle(r: 3.6 mm) - circle(d: 5.1 mm) }
  nose = extrude(nose_plan, 0.4 mm)
  sketch hex_plan on xy(10.9 mm) { hex = ngon(6, across: 8.15 mm) }
  hex = cut(hex_plan, depth: 4.1 mm, down: false)
  sketch slit_plan on xy(20 mm) { slit = rect(4 mm, 0.7 mm, center: [5 mm, 0]) }
  slit = cut(slit_plan, depth: 16 mm, down: false)
''','ring.bottom')
part('takeup_spring','Take-up spring','"301 spring steel" (density: 7900 kg/m3)','#6d7278','bought','''  // rough: drawn as a ring. The real one is a coiled strip.
  designation "Flat spiral spring from a heavy-duty retractable badge reel, strip about 6 mm wide"
  sketch plan on xy(27.5 mm) { coil = circle(r: 12.4 mm) - circle(r: 8.6 mm) }
  coil = extrude(plan, 6 mm)
''')
part('pawl_spring','Pawl spring',ST_,'#b9bec3','bought','''  // rough: drawn as a rod between its two hooks.
  param length = 6 mm in 3..16 mm "Length"
  designation "Light tension spring, 0.2 mm wire, 2.5 to 3 mm across, about 10 mm long"
  sketch plan on xy { coil = circle(d: 2.6 mm) }
  coil = extrude(plan, length)
  frame along = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
''')
part('bolt','Bolt',ST_,'#8f959b','bought','''  param d = 5 mm in 3..6 mm "Thread"
  param length = 50 mm in 10..70 mm "Length"
  designation "M{d:mm} × {length:mm} mm hex head bolt, 8.8, fully threaded"
  // z = 0 is under the head.
  sketch rod_plan on xy { rod = circle(d: d) }
  rod = extrude(rod_plan, length)
  sketch head_plan on xy { head = ngon(6, across: 8 mm) }
  head = extrude(head_plan, 3.5 mm, down: true)
''')
part('nut','Nut',ST_,STC,'bought','''  param d = 3 mm in 3..5 mm "Thread"
  param across = 5.5 mm in 5..9 mm "Across flats"
  param high = 2.4 mm in 2..5 mm "Height"
  designation "M{d:mm} hex nut"
  sketch plan on xy { nut = ngon(6, across: across) - circle(d: d) }
  nut = extrude(plan, high)
''')
part('washer','Washer',ST_,'#8f959b','bought','''  param d = 3 mm in 3..5 mm "For thread"
  param outside = 7 mm in 5..20 mm "Outside"
  param high = 0.5 mm in 0.4..1.5 mm "Thickness"
  designation "M{d:mm} washer, {outside:mm} mm outside"
  sketch plan on xy { ring = circle(d: outside) - circle(d: d + 0.2 mm) }
  ring = extrude(plan, high)
''')
part('bush','Pawl sleeve','"360 brass"','#d0a548','bought','''  designation "Round brass spacer, 3.2 mm bore, 5 mm outside, 4 mm long"
  sketch plan on xy { ring = circle(d: 5 mm) - circle(d: 3.2 mm) }
  ring = extrude(plan, 4 mm)
''')
part('screw','Screw',ST_,STC,'bought','''  param d = 4 mm in 3..4 mm "Thread"
  param length = 10 mm in 6..50 mm "Length"
  designation "M{d:mm} × {length:mm} mm button head screw"
  sketch rod_plan on xy { rod = circle(d: d) }
  rod = extrude(rod_plan, length, down: true)
  sketch head_plan on xy { head = circle(d: d * 1.85) }
  head = extrude(head_plan, d * 0.55)
''')
part('sunk_screw','Countersunk screw',ST_,STC,'bought','''  param d = 4 mm in 3..4 mm "Thread"
  param length = 40 mm in 6..50 mm "Length"
  designation "M{d:mm} × {length:mm} mm countersunk screw"
  sketch half on xz { half = polygon([[0, 0], [0.95 * d, 0], [d / 2, -0.45 * d], [d / 2, -length], [0, -length]]) }
  body = revolve(half, axis: y)
''')
part('grub','Set screw',ST_,STC,'bought','''  designation "M3 × 10 mm set screw"
  sketch plan on xy { rod = circle(d: 3 mm) }
  rod = extrude(plan, 10 mm)
''')
# =============== base and front plate
COL=json.load(open('cols.json')) if os.path.exists('cols.json') else [(-62,-20),(-62,60),(60,-60),(128,40),(-5,-90)]
uc=D[0]-RD
def hull(P_):
    from shapely.geometry import MultiPoint; return MultiPoint(P_).convex_hull
def fine(q,n=24): return list(q.simplify(.4).exterior.coords)[:-1]
circ=lambda p,r:[(p[0]+r*math.cos(k*pi/12),p[1]+r*math.sin(k*pi/12)) for k in range(24)]
hold=[]
for h,m in zip(HH,MAG):
    for a in m:
        for s in(19.,-19.): c,sn=math.cos(rad(a)),math.sin(rad(a)); hold.append((h[0]+TABX*c-s*sn,h[1]+TABX*sn+s*c))
RAILS=json.load(open('railscrews.json')) if os.path.exists('railscrews.json') else [(-10,109.4),(50,109.4),(-10,-109.4),(50,-109.4)]
WALL=json.load(open('wall.json')) if os.path.exists('wall.json') else [(-50,75),(40,75)]
P0=[q for p in hold for q in circ(p,6)]+[q for p in COL for q in circ(p,8)]+[q for p in RAILS for q in circ(p,7.5)]+[q for p in(A,B,*GG,*HH) for q in circ(p,9)]+circ(D,14)+[q for p in WALL for q in circ((p[0],p[1]-4),12)]+[(uc-14,-98.5),(uc+14,-98.5)]
base_o=hull(P0); P1=circ(D,37)+[q for p in(A,*GG,*HH) for q in circ(p,8)]+[q for p in COL for q in circ(p,8)]; front_o=hull(P1)
kh=[KEYH(*p) for p in WALL]
if __name__=='__main__':
    from shapely import minimum_bounding_circle as mbc
    for n,o in(('base',base_o),('front',front_o)): c=mbc(o); print(n,'circle across %.0f mm'%(2*math.sqrt(c.area/pi)),[round(x) for x in o.bounds])
part('base','Movement base',PG,BLK,'made by print(walls: 5, infill: 30)',f'''  // Everything that turns the camshaft hangs on this plate. Its back lies on the wall. Origin under the camshaft pinion, z = 0 on its front.
  sketch plan on xy(-9 mm) {{ plate = polygon({pts(fine(base_o))}) }}
  plate = extrude(plan, 9 mm)
  sketch column_plan on xy(-1 mm) {{ columns = {' + '.join(f'circle(r: 7.5 mm, center: {pt(p)})' for p in COL)} }}
  columns = extrude(column_plan, {f(ZF+1)} mm)
  column_holes = hole(columns.top, at: {pts(COL)}, d: 4.4 mm, depth: 42 mm)
  sketch nut_plan on xy(9 mm) {{ slots = {' + '.join(f'rect(7.2 mm, 13 mm, center: {pt((p[0],p[1]+2.2))})' for p in COL)} }}
  nut_slots = cut(nut_plan, depth: 3.5 mm, down: false)
  // Pinion pin's boss, and ledges that keep the bearings' inner rings clear.
  sketch ledge_plan on xy(-1 mm) {{ ledge = circle(r: 2.8 mm, center: {pt(B)}) }}
  ledge = extrude(ledge_plan, 1.3 mm)
  sketch boss_plan on xy(-1 mm) {{ boss = circle(r: 5.3 mm, center: {pt(D)}) }}
  boss = extrude(boss_plan, 2.85 mm)
  frame front = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
  bearing_seats = hole(front, at: {pts([*GG,*HH])}, d: 8.04 mm, depth: 3 mm)
  second_seat = hole(front, at: {pt(A)}, d: 8.04 mm, depth: 2.55 mm)
  pin_rooms = hole(front, at: {pts([A,*GG,*HH])}, d: 5.5 mm, depth: 4 mm)
  frame ledge_top = place(origin: [0, 0, 0.3 mm], z: [0, 0, 1], x: [1, 0, 0])
  pin_hole = hole(ledge_top, at: {pt(B)}, d: 4 mm, depth: 8.3 mm)
  frame back = place(origin: [0, 0, -9 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame boss_top = place(origin: [0, 0, 1.85 mm], z: [0, 0, 1], x: [1, 0, 0])
  post_hole = hole(boss_top, at: {pt(D)}, d: 5.1 mm)
  sketch hex_plan on xy(-9 mm) {{ hexes = ngon(6, across: 8.15 mm, center: {pt(D)}) }}
  post_pocket = cut(hex_plan, depth: 5.6 mm, down: false)
  sketch small_plan on xy(-9 mm) {{ hexes = {' + '.join(f'ngon(6, across: 5.7 mm, center: {pt(p)})' for p in hold)} }}
  nut_pockets = cut(small_plan, depth: 5 mm, down: false)
  holder_holes = hole(front, at: {pts(hold)}, d: 3.4 mm)
  rail_holes = hole(front, at: {pts(RAILS)}, d: 4.4 mm)
  sketch rail_plan on xy(-9 mm) {{ heads = {' + '.join(f'circle(d: 8.4 mm, center: {pt(p)})' for p in RAILS)} }}
  head_pockets = cut(rail_plan, depth: 4 mm, down: false)
  sketch key_plan on xy(-9 mm) {{ keys = {' + '.join(k[0] for k in kh)} }}
  keyholes = cut(key_plan, depth: 4.2 mm, down: false)
  sketch key_room_plan on xy(-5 mm) {{ keys = {' + '.join(k[1] for k in kh)} }}
  key_rooms = cut(key_room_plan, depth: 4 mm, down: false)
  // The cord passes between two steel pins, which keep it square to the drum and off the wall.
  sketch guide_plan on xy(-1 mm) {{ guide = rect(26 mm, 9 mm, center: {pt((uc,-93.8))}) }}
  guide = extrude(guide_plan, 37 mm)
  sketch gap_plan on xy(23 mm) {{ gap = rect(9 mm, 12 mm, center: {pt((uc,-93.8))}) }}
  cord_gap = cut(gap_plan, depth: 14 mm, down: false)
  frame guide_side = place(origin: {pt((uc+13,-93.8,29))}, z: [1, 0, 0], x: [0, 1, 0])
  guide_holes = hole(guide_side, at: [[0, 2.95 mm], [0, -2.95 mm]], d: 4 mm, depth: 21 mm)
  frame guide_a = place(origin: {pt((uc-8,-93.8,26.05))}, z: [1, 0, 0], x: [0, 1, 0])
  frame guide_b = place(origin: {pt((uc-8,-93.8,31.95))}, z: [1, 0, 0], x: [0, 1, 0])
''','plate.bottom')
part('front_plate','Movement front plate',PG,BLK,'made by print(walls: 5, infill: 40)',f'''  // z = 0 is its back. Prints face down. The ring of teeth is the catch: if the drum races, two pawls are meant to fly out into it.
  sketch plan on xy {{ plate = polygon({pts(fine(front_o))}) }}
  plate = extrude(plan, {f(FP)} mm)
  sketch ring_plan on xy(-4.3 mm) {{ ring = circle(r: 36 mm, center: {pt(D)}) - polygon({pts([(x+D[0],y+D[1]) for x,y in ring])}) }}
  ring = extrude(ring_plan, 5 mm)
  frame inner = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])
  sketch groove_plan on xy(-0.1 mm) {{ groove = circle(r: 20.5 mm, center: {pt(D)}) - circle(r: 10.6 mm, center: {pt(D)}) }}
  groove = cut(groove_plan, depth: 2.3 mm, down: false)
  bearing_seats = hole(inner, at: {pts([(x,-y) for x,y in(A,*GG,*HH)])}, d: 8.04 mm, depth: 3 mm)
  pin_rooms = hole(inner, at: {pts([(x,-y) for x,y in(A,*GG,*HH)])}, d: 5.5 mm, depth: 3.4 mm)
  post_hole = hole(plate.top, at: {pt(D)}, d: 5.1 mm)
  column_holes = hole(plate.top, at: {pts(COL)}, d: 4.4 mm, countersink_d: 8 mm)
''','plate.top')
part('wall_screw','Wall screw',ST_,STC,'bought','''  designation "5 × 60 mm pan head wood screw, into a stud or a rated wall plug"
  sketch rod_plan on xy { rod = circle(d: 5 mm) }
  rod = extrude(rod_plan, 4.4 mm)
  sketch head_plan on xy(4.3 mm) { head = circle(d: 9.5 mm) }
  head = extrude(head_plan, 3 mm)
''')
# =============== weight and cord
part('weight','Clock weight','"360 brass"','#d0a548','bought','''  designation "Grandfather clock weight: 60 × 245 mm brass shell with threaded rod, its 4.5 kg (9.9 lb) lead filler, and a closed eye to fit the rod"
  mass 4.5 kg
  // Bought as a shell, a lead filler and a closed eye. z = 0 is the top of the hook's eye.
  sketch half on xz { half = path([0, -22 mm], line([4 mm, -22 mm]), line([4 mm, -26 mm]), line([27 mm, -26 mm]), arc([30 mm, -29 mm], through: [29.12 mm, -26.88 mm]), line([30 mm, -268 mm]), arc([27 mm, -271 mm], through: [29.12 mm, -270.12 mm]), line([5 mm, -271 mm]), line([5 mm, -276 mm]), line([0, -276 mm])) }
  body = revolve(half, axis: y)
  sketch eye_plan on xz(-1.5 mm) { eye = circle(r: 9 mm, center: [0, -13 mm]) - circle(r: 6 mm, center: [0, -13 mm]) }
  eye = extrude(eye_plan, 3 mm)
'''.replace('line([5 mm, -271 mm]), line([5 mm, -276 mm]), line([0, -276 mm])','line([0, -271 mm])').replace('r: 9 mm, center: [0, -13 mm]','r: 9 mm, center: [0, -14 mm]').replace('r: 6 mm, center: [0, -13 mm]','r: 6 mm, center: [0, -14 mm]'))
part('shackle','Bow shackle',SS,'#c9ced3','bought','''  designation "Stainless bow shackle, M4, about 20 mm long"
  // rough: drawn as a closed ring. z = 0 is where the cord's loop bears.
  sketch plan on yz(-1.6 mm) { ring = circle(r: 7.6 mm, center: [0, -6 mm]) - circle(r: 4.4 mm, center: [0, -6 mm]) }
  ring = extrude(plan, 3.2 mm)
''')
part('cord','Cord','"Nylon braid" (density: 1140 kg/m3)','#26272a','bought','''  // rough: drawn straight. Its turns on the drum are left out.
  designation "Braided nylon twine, about 1.7 mm, black, rated 1000 N (225 lb) or more, 3 m"
  param length = 300 mm in 50..1700 mm "Hanging length"
  sketch plan on xy { line = circle(d: 1.7 mm) }
  line = extrude(plan, length, down: true)
''')
part('leader','Elastic leader','"Natural rubber" (density: 1000 kg/m3)','#26272a','bought',"""  // rough: drawn as a plain loop. It gives, so a jolt never reaches the cord or the gears as a sharp pull. The nylon cord runs on beside it with slack, and takes over if the rubber fails.
  designation "Shock cord, 3 mm, black: one loop, 90 mm long before it is loaded"
  sketch plan on yz(-1.5 mm) { loop = circle(r: 5.4 mm, center: [0, 0.2 mm]) + circle(r: 5.4 mm, center: [0, 125.7 mm]) + rect(6.2 mm, 117 mm, center: [0, 63 mm]) - circle(r: 2.8 mm, center: [0, 0.2 mm]) - circle(r: 2.8 mm, center: [0, 125.7 mm]) - rect(0.2 mm, 125.5 mm, center: [0, 63 mm]) }
  loop = extrude(plan, 3 mm)
""")
