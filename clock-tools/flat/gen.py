import sys, json, os, re, math
from base import *
V=sys.argv[1] if len(sys.argv)>1 else 'v'; H=V=='h'; O=f'{V}/project/'; os.makedirs(O,exist_ok=True)
SG=-1 if H else 1                                     # sense of the cam as the weight falls
f=lambda x:('%.4f'%x).rstrip('0').rstrip('.') if abs(x)>5e-5 else '0'
mm=lambda x:f(x)+(' mm' if f(x)!='0' else ''); pt=lambda p:'['+', '.join(mm(x) for x in p)+']'; pts=lambda q:'['+', '.join(pt(p) for p in q)+']'
BED={'cam_half':'disc.bottom','cam_spacer':'ring.bottom','bevel_sleeve':'ring.bottom','journal':'ring.bottom','shaft_bracket':'plate.bottom','clip':'block.bottom','lever_clip':'pad.bottom','second_wheel':'boss.bottom','cam_pinion':'boss.bottom','long_pinion':'boss.bottom','governor_wheel':'teeth.bottom','disc_pinion':'flange.bottom','great_wheel':'wheel.bottom','catch_ring':'ring.bottom','pawl':'arm.bottom','drum':'flange.bottom','drum_lid':'flange.bottom','spring_core':'ring.bottom','magnet_holder':'base.bottom','wall_pad':'pad.bottom','sleeve':'ring.bottom','bevel_block':'arm.top'}
def part(n,title,mat,col,made,body):
    if n in BED: body=body.rstrip()+f'\n  frame print_bed = place({BED[n]}, at: [0, 0])\n'
    for m in list(re.finditer(r'cut\((\w+), depth: ([\d.]+) mm, down: false\)',body)):   # cuts go down, so lift the sketch to the cut's top
        p,d=m.group(1),float(m.group(2)); z=re.search(rf'sketch {p} on xy\((-?[\d.]+) mm\)',body)
        if z: body=body.replace(z.group(0),f'sketch {p} on xy({f(float(z.group(1))+d)} mm)')
        body=body.replace(m.group(0),f'cut({p}, depth: {f(d)} mm)')
    open(O+n+'.part.txt','w').write(f'partdown 3\npart "{title}" {{\n  material {mat}\n  color "{col}"\n  {made}\n{body.rstrip()}\n  frame seat = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])\n  frame flip = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])\n}}\n')
PR='made by print(walls: 4, infill: 40)\n  or made by print(process: "SLS"), material "PA12"'; PS=PR.replace('infill: 40','infill: 100')
BLK='#1b1c1f'; AL='"5052 aluminium" (density: 2680 kg/m3)'; ST='"Steel" (density: 7850 kg/m3)'; SS='"304 stainless"'; BB='"52100 steel" (density: 7800 kg/m3)'
VC=84.; U0=-360. if H else -160.; HC=1650. if H else 1600.; RV=105.; HL=508.
GAPS=[-12,-10,1,12] if H else [-12,-5,4,12]; K0=int(U0/40)
# ---- arbors, relative to U0
CC=49.2; pol=lambda o,a,r=CC:(o[0]+r*math.cos(rad(a)),o[1]+r*math.sin(rad(a)))
RD=16.4; B=(0.,VC); A=(20.,VC-math.sqrt(CC**2-400)); tAB=math.degrees(math.atan2(B[1]-A[1],B[0]-A[0])); tAD=180+math.degrees(math.asin((A[1]-RD)/CC)); D=pol(A,tAD)
tG=(-18.,-75.); ZG=78; CG=46.2; GG=[pol(A,t) for t in tG]; tH=(4.,-50.); HH=[pol(g,t,CG) for g,t in zip(GG,tH)]; MAG=((-32.,32.),(-52.,14.))
WZ=(29.,36.)                                          # height of the two governor wheels
STAND=[(-74.,-40.),(-66.,64.),(6.,-70.),(120.,-62.),(110.,62.) if 0 else (152.,-16.)]
if __name__=='__main__': print('A',A,'D',D,'G',GG,'H',HH,'tAD',tAD)
# =============== slats
MIR='"Aluminium composite mirror sheet" (density: 1270 kg/m3)'
part('slat','Mirror slat',MIR,'#dfe6ea','made by saw\n  or made by cnc_router',f'''  param lo_a = -130 mm in -500..0 mm "One end, near edge"
  param lo_b = -130 mm in -500..0 mm "One end, far edge"
  param hi_a = 130 mm in 0..500 mm "Other end, near edge"
  param hi_b = 130 mm in 0..500 mm "Other end, far edge"
  param wide = {SW} mm in 30..36 mm "Width"
  // The back sits {CB} mm in front of the axle. Mirror outward, gold film on the back.
  sketch plan on xy({CB} mm) {{ sheet = polygon([[-wide / 2, lo_a], [wide / 2, lo_b], [wide / 2, hi_b], [-wide / 2, hi_a]], corner: 1 mm) }}
  sheet = extrude(plan, 3 mm)
  color sheet.bottom "#c99a3a"
  // The axle runs along y. Turning about -y tips the lever toward +x.
  frame pivot = place(origin: [0, 0, 0], z: [0, -1, 0], x: [1, 0, 0])
''')
part('axle','Slat axle',SS,'#3a3c40','made by saw','''  sketch plan on xz(-107.5 mm) { rod = circle(d: 3 mm) }
  rod = extrude(plan, 215 mm)
''')
part('clip','Slat clip','"PETG"',BLK,PR,'''  // Tapes to the slat's back and grips the axle. The nose touches only the bearing's inner ring. The thread below takes a balance screw.
  sketch plan on xz(90 mm) { block = polygon([[-12 mm, 4.3 mm], [-12 mm, 2.3 mm], [-6 mm, -1 mm], [-6 mm, -10 mm], [6 mm, -10 mm], [6 mm, -1 mm], [12 mm, 2.3 mm], [12 mm, 4.3 mm]]) }
  block = extrude(plan, 13.8 mm)
  sketch nose_plan on xz(103 mm) { nose = circle(r: 2.2 mm) }
  nose = extrude(nose_plan, 1.2 mm)
  frame end = place(origin: [0, -104.2 mm, 0], z: [0, -1, 0], x: [1, 0, 0])
  bore = hole(end, at: [0, 0], d: 3.05 mm)
  frame below = place(origin: [0, -96.5 mm, -10 mm], z: [0, 0, -1], x: [1, 0, 0])
  tail_hole = hole(below, at: [0, 0], d: 6.8 mm, depth: 7.5 mm)
  frame side = place(origin: [6 mm, -93 mm, 0], z: [1, 0, 0], x: [0, 1, 0])
  grub_hole = hole(side, at: [0, 0], d: 2.5 mm, depth: 5 mm)
  frame grub = place(origin: [1.5 mm, -93 mm, 0], z: [1, 0, 0], x: [0, 1, 0])
''')
part('lever_clip','Lever clip','"PETG"',BLK,PR,f'''  // The lever behind the axle carries the ball that rides in the cam.
  sketch pad_plan on xz(-103.8 mm) {{ pad = polygon([[-12 mm, 4.3 mm], [-12 mm, 2.3 mm], [-5 mm, -2 mm], [-3.5 mm, -4 mm], [3.5 mm, -4 mm], [5 mm, -2 mm], [12 mm, 2.3 mm], [12 mm, 4.3 mm]]) }}
  pad = extrude(pad_plan, 26 mm)
  sketch lever_plan on xz(-90 mm) {{ lever = rect(9 mm, 12 mm, center: [0, -4 mm], corner: 1 mm) }}
  lever = extrude(lever_plan, 12 mm)
  sketch nose_plan on xz(-104.2 mm) {{ nose = circle(r: 2.2 mm) }}
  nose = extrude(nose_plan, 1.2 mm)
  frame end = place(origin: [0, 104.2 mm, 0], z: [0, 1, 0], x: [1, 0, 0])
  bore = hole(end, at: [0, 0], d: 3.05 mm)
  frame below = place(origin: [0, {VC} mm, -10 mm], z: [0, 0, -1], x: [1, 0, 0])
  stud_hole = hole(below, at: [0, 0], d: 2.5 mm, depth: 8 mm)
  frame side = place(origin: [5 mm, 97 mm, 0], z: [1, 0, 0], x: [0, 1, 0])
  grub_hole = hole(side, at: [0, 0], d: 2.5 mm, depth: 5 mm)
  frame grub = place(origin: [1.5 mm, 97 mm, 0], z: [1, 0, 0], x: [0, 1, 0])
''')
part('ball_stud','Ball stud',ST,'#c9ced3','bought',f'''  designation "Steel ball stud, 5.8 mm ball, M3 × 8 mm thread (RC car part)"
  sketch half on xz {{ half = path([0, {-D_-2.9:.2f} mm], arc([1.4 mm, {-D_+math.sqrt(2.9**2-1.4**2):.4f} mm], through: [2.9 mm, {-D_:.2f} mm]), line([1.4 mm, -2.2 mm]), line([0, -2.2 mm])) }}
  stud = revolve(half, axis: y)
''')
part('tape','Mirror tape','"Acrylic foam tape" (density: 700 kg/m3)','#2a2b2e','bought',f'''  designation "Double-sided acrylic foam tape, 0.5 mm thick, 24 mm wide, {{length:mm}} mm piece"
  param from_y = -103.8 mm in -110..110 mm "Start"
  param length = 13.8 mm in 5..40 mm "Length"
  sketch plan on xy(4.3 mm) {{ pad = rect(24 mm, length, center: [0, from_y + length / 2]) }}
  pad = extrude(plan, {f(CB-4.3)} mm)
''')
part('grub','Set screw',ST,'#5a5e63','bought','''  param d = 3 mm in 3..8 mm "Thread"
  param length = 4 mm in 3..40 mm "Length"
  designation "M{d:mm} × {length:mm} mm set screw"
  sketch plan on xy { rod = circle(d: d) }
  rod = extrude(plan, length)
''')
if H: part('balance_nut','Balance nut',ST,'#5a5e63','bought','''  designation "M8 hex nut"
  sketch plan on xy { nut = ngon(6, across: 13 mm) - circle(d: 8 mm) }
  nut = extrude(plan, 6.5 mm)
''')
if H: part('balance_block','End balance block',ST,'#3a3c40','made by saw then drill','''  // The first and last slat use this short block in place of nuts, so nothing swings past the mirrors.
  sketch plan on xy { block = rect(12 mm, 28 mm, center: [0, 7 mm]) }
  block = extrude(plan, 6 mm)
  m8 = hole(block.top, at: [0, 0], thread: "M8")
''')
def bearing(n,des,di,do,w,df=0,wf=0):
    part(n,'Flanged bearing' if df else 'Ball bearing',BB,'#b9bec3','bought',f'''  designation "{des}"
  // z = 0 is {"where the flange meets the plate" if df else "one side"}.
  sketch plan on xy {{ ring = circle(d: {do} mm) - circle(d: {di} mm) }}
  ring = extrude(plan, {f(w-wf)} mm)
'''+(f'''  sketch flange_plan on xy(-{wf} mm) {{ flange = circle(d: {df} mm) - circle(d: {di} mm) }}
  flange = extrude(flange_plan, {wf} mm)
''' if df else ''))
bearing('bearing_3','MF63ZZ flanged ball bearing, 3 × 6 × 2.5 mm',3,6,2.5,7.2,.6); bearing('bearing_4','MF84ZZ flanged ball bearing, 4 × 8 × 3 mm',4,8,3,9.2,.6)
bearing('bearing_6','MR106ZZ ball bearing, 6 × 10 × 3 mm',6,10,3); bearing('bearing_10','6700ZZ ball bearing, 10 × 15 × 4 mm',10,15,4)
# =============== cams, on a 6 mm hex bar. local z along the shaft, local x is the high side
CR=14.6; HW=2.97/math.cos(rad(BETA)); TB=math.tan(rad(BETA)); CH=11.; GAP=P-2*CH
HEX=lambda a:f'turn(ngon(6, across: 6.1 mm), angle)'
part('cam_half','Cam half','"PETG"',BLK,PS,f'''  param angle = 0 deg in 0..59 deg "Hex turned by"
  // Two of these face each other. The slanted slot between them carries one slat's ball, pushing it both ways.
  sketch plan on xy({-CH} mm) {{ disc = circle(r: {CR} mm) - {HEX(0)} }}
  disc = extrude(plan, {f(CH+CR*TB+1)} mm)
  sketch slope_plan on xz(20 mm) {{ above = polygon([[-20 mm, {mm(-20*TB-HW)}], [20 mm, {mm(20*TB-HW)}], [20 mm, 30 mm], [-20 mm, 30 mm]]) }}
  slope = cut(slope_plan, depth: 40 mm, down: false)
  sketch hub_plan on xy({-CH} mm) {{ hub = circle(r: 5.6 mm) - {HEX(0)} }}
  hub = extrude(hub_plan, {f(CH+6*TB)} mm)
  sketch mid_plan on xz(20 mm) {{ above = polygon([[-20 mm, {mm(-20*TB)}], [20 mm, {mm(20*TB)}], [20 mm, 30 mm], [-20 mm, 30 mm]]) }}
  mid = cut(mid_plan, depth: 40 mm, down: false)
  frame turned = place(origin: [0, 0, 0], z: [0, 0, -1], x: [-1, 0, 0])
''')
part('hex_bar','Camshaft bar',SS,'#3a3c40','made by saw',f'''  param length = {f(25*P+2*CH)} mm in 200..1100 mm "Length"
  // Bright 6 mm hex bar. The cams can only sit at the right angles on it.
  sketch plan on xy(-length / 2) {{ bar = ngon(6, across: 6 mm) }}
  bar = extrude(plan, length)
''')
part('cam_spacer','Cam spacer','"PETG"',BLK,PR,f'''  sketch plan on xy({-GAP/2} mm) {{ ring = circle(d: 11 mm) - ngon(6, across: 6.2 mm) }}
  ring = extrude(plan, {f(GAP)} mm)
''')
part('bevel_sleeve','Bevel sleeve','"PETG"',BLK,PR,'''  // Keeps the camshaft bevel from sliding along the bar.
  sketch plan on xy(-8.9 mm) { ring = circle(r: 4.2 mm) - ngon(6, across: 6.1 mm) }
  ring = extrude(plan, 13.6 mm)
''')
part('journal','Camshaft journal','"PETG"',BLK,PS,f'''  // Turns the hex bar round for its bearing. The shoulder sets the bearing's place.
  sketch plan on xy({-GAP/2} mm) {{ ring = circle(d: 9.97 mm) - ngon(6, across: 6.1 mm) }}
  ring = extrude(plan, {f(GAP)} mm)
  sketch collar_plan on xy({-GAP/2} mm) {{ collar = circle(d: 12 mm) - ngon(6, across: 6.1 mm) }}
  collar = extrude(collar_plan, {f(GAP/2-2)} mm)
''')
part('shaft_bracket','Camshaft bracket','"PETG"',BLK,PR,f'''  // z = 0 is the panel's front. x runs along the camshaft.
  sketch plan on yz(-4 mm) {{ plate = rect(26 mm, {f(ZC-9)} mm, center: [0, {f((ZC-9)/2)} mm]) + circle(r: 10.6 mm, center: [0, {f(ZC-9)} mm]) }}
  plate = extrude(plan, 8 mm)
  frame bore_end = place(origin: [4 mm, 0, {f(ZC-9)} mm], z: [1, 0, 0], x: [0, 1, 0])
  seat_bore = hole(bore_end, at: [0, 0], d: 15.05 mm, depth: 6 mm)
  through = hole(bore_end, at: [0, 0], d: 12.8 mm)
  frame under = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])
  pilots = hole(under, at: [[0, 9 mm], [0, -9 mm]], d: 2.6 mm, depth: 11 mm)
  frame ring_seat = place(origin: [-2 mm, 0, {f(ZC-9)} mm], z: [1, 0, 0], x: [0, 1, 0])
''')
# bevel pair, 14 teeth, module 1, apex at the origin, gear on +z
def bevel(n,t,hub,bore,extra=''):
    part(n,t,'"PA12"','#26272a','made by print(process: "SLS")\n  or made by print(walls: 6, infill: 100), material "PETG"',f'''  // 45 degree bevel, 14 teeth. Its cone's tip is at the origin.
  sketch small on xy(4.9 mm) {{ teeth = gear(14, module: 0.7 mm, cone: 45 deg, backlash: 0.28 mm) }}
  sketch large on xy(7 mm) {{ teeth = gear(14, module: 1 mm, cone: 45 deg, backlash: 0.4 mm) }}
  teeth = loft([small, large])
{hub}  {bore}
{extra}''')
bevel('bevel_shaft','Camshaft bevel','''  sketch hub_plan on xy(7 mm) { hub = circle(r: 5.2 mm) }
  hub = extrude(hub_plan, 1.9 mm)
''','sketch bore_plan on xy(8.9 mm) { hex = ngon(6, across: 6.1 mm) }\n  bore = cut(bore_plan)')
bevel('bevel_arbor','Arbor bevel','''  sketch hub_plan on xy(7 mm) { hub = circle(r: 5.2 mm) }
  hub = extrude(hub_plan, 7.3 mm)
''','sketch bore_plan on xy(14.3 mm) { bore = circle(d: 4.05 mm) }\n  bore = cut(bore_plan)','''  frame side = place(origin: [0, 5.2 mm, 11 mm], z: [0, 1, 0], x: [1, 0, 0])
  grub_hole = hole(side, at: [0, 0], d: 2.5 mm, depth: 5.2 mm)
  frame grub = place(origin: [0, 2 mm, 11 mm], z: [0, 1, 0], x: [1, 0, 0])
''')
# =============== movement. z = 0 of these parts is the panel's front (9 mm from the wall) unless said
GR=lambda r,z:f'''  frame side = place(origin: [0, {r} mm, {z} mm], z: [0, 1, 0], x: [1, 0, 0])
  grub_hole = hole(side, at: [0, 0], d: 2.5 mm, depth: {r} mm)
  frame grub = place(origin: [0, 2 mm, {z} mm], z: [0, 1, 0], x: [1, 0, 0])
'''
part('second_wheel','Second wheel and pinion','"PETG"','#26272a',PS,'''  // One print: 84 teeth below, 14 above, so nothing between them can slip.
  sketch boss_plan on xy(0.8 mm) { boss = circle(r: 3 mm) }
  boss = extrude(boss_plan, 1 mm)
  sketch wheel_plan on xy(1 mm) { teeth = gear(84, module: 1 mm, backlash: 0.2 mm) - spin(circle(d: 15 mm, center: [26 mm, 0]), count: 6) }
  wheel = extrude(wheel_plan, 5 mm)
  sketch pinion_plan on xy(6 mm) { teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }
  pinion = extrude(pinion_plan, 12.5 mm)
  sketch neck_plan on xy(18.5 mm) { neck = circle(r: 5.2 mm) }
  neck = extrude(neck_plan, 22.6 mm)
  sketch bore_plan on neck.top { bore = circle(d: 4.05 mm) }
  bore = cut(bore_plan)
'''+GR(5.2,32))
part('cam_pinion','Camshaft pinion','"PETG"','#26272a',PS,'''  sketch boss_plan on xy(0.8 mm) { boss = circle(r: 3 mm) }
  boss = extrude(boss_plan, 6.1 mm)
  sketch plan on xy(1 mm) { teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }
  teeth = extrude(plan, 5.2 mm)
  sketch bore_plan on boss.top { bore = circle(d: 4.02 mm) }
  bore = cut(bore_plan)
''')
part('long_pinion','Governor pinion','"PETG"','#26272a',PS,'''  param rise = 20 mm in 15..30 mm "Height of its wheel"
  // The hexagon on top carries the governor wheel.
  sketch boss_plan on xy(0.8 mm) { boss = circle(r: 3 mm) }
  boss = extrude(boss_plan, 1 mm)
  sketch plan on xy(1 mm) { teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }
  teeth = extrude(plan, 5.2 mm)
  sketch neck_plan on xy(5 mm) { neck = circle(r: 4 mm) }
  neck = extrude(neck_plan, rise - 5 mm)
  sketch hex_plan on xy(rise - 1 mm) { hex = ngon(6, across: 8 mm) }
  hex = extrude(hex_plan, 6 mm)
  sketch bore_plan on hex.top { bore = circle(d: 4.05 mm) }
  bore = cut(bore_plan)
  frame side = place(origin: [0, 4 mm, 10 mm], z: [0, 1, 0], x: [1, 0, 0])
  grub_hole = hole(side, at: [0, 0], d: 2.5 mm, depth: 4 mm)
  frame grub = place(origin: [0, 2 mm, 10 mm], z: [0, 1, 0], x: [1, 0, 0])
''')
part('governor_wheel','Governor wheel, 78 teeth','"PETG"','#26272a',PS,'''  sketch plan on xy { teeth = gear(78, module: 1 mm, backlash: 0.2 mm) - ngon(6, across: 8.1 mm) - spin(circle(d: 16 mm, center: [23.5 mm, 0]), count: 6) }
  teeth = extrude(plan, 5 mm)
''')
part('disc_pinion','Brake disc hub and pinion','"PETG"','#26272a',PS,'''  param rise = 5 mm in 4..14 mm "Pinion above the disc"
  // z = 0 is the disc's top. Flange, cone and 14 teeth in one print.
  sketch flange_plan on xy { flange = circle(r: 12 mm) }
  flange = extrude(flange_plan, 3 mm)
  sketch neck_plan on xy(3 mm) { neck = circle(r: 7.6 mm) }
  neck = extrude(neck_plan, rise - 3 mm)
  sketch plan on xy(rise) { teeth = gear(14, module: 1 mm, backlash: 0.2 mm) }
  teeth = extrude(plan, 6 mm)
  sketch bore_plan on teeth.top { bore = circle(d: 3.05 mm) }
  bore = cut(bore_plan)
  frame under = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])
  screw_holes = hole(under, at: [[8.5 mm, 0], [-4.25 mm, 7.361 mm], [-4.25 mm, -7.361 mm]], d: 1.7 mm, depth: 2.6 mm)
''')
part('disc','Brake disc','"1050 aluminium" (density: 2710 kg/m3)','#2d2e32','made by laser\n  or made by machine','''  // Plain aluminium. Magnets drag on it without touching. z = 0 is its top.
  sketch plan on xy { disc = circle(d: 82 mm) - circle(d: 3.1 mm) - spin(circle(d: 2.2 mm, center: [8.5 mm, 0]), count: 3) }
  disc = extrude(plan, 5 mm, down: true)
''')
part('sleeve','Spacer sleeve','"PETG"',BLK,PR,'''  param bore = 4.1 mm in 3..6.4 mm "Bore"
  param outside = 6.5 mm in 5..11 mm "Outside"
  param length = 10 mm in 0.5..40 mm "Length"
  sketch plan on xy { ring = circle(d: outside) - circle(d: bore) }
  ring = extrude(plan, length)
''')
part('arbor','Arbor',SS,'#3a3c40','made by saw','''  param d = 4 mm in 3..4 mm "Across"
  param length = 47 mm in 15..60 mm "Length"
  sketch plan on xy { rod = circle(d: d) }
  rod = extrude(plan, length)
''')
RM=28.5; RB=43.
part('magnet','Disc magnet','"Neodymium N42" (density: 7500 kg/m3)','#6d7176','bought','''  designation "Neodymium disc magnet, 25 × 5 mm, N42"
  sketch plan on xy { disc = circle(d: 25 mm) }
  disc = extrude(plan, 5 mm)
''')
part('magnet_holder','Magnet holder','"PETG"',BLK,PS,f'''  // Origin on the disc's axis. Two magnets face each other across the disc. Slide it out for a faster wave; the slots keep most of the brake in.
  sketch base_plan on xy {{ base = rect(20 mm, 29 mm, center: [38.5 mm, 0], corner: 2 mm) + circle(r: 14.2 mm, center: [{RM} mm, 0]) + rect(11 mm, 46 mm, center: [43 mm, 0], corner: 2 mm) - slot(from: [41 mm, 19 mm], to: [45 mm, 19 mm], width: 3.3 mm) - slot(from: [41 mm, -19 mm], to: [45 mm, -19 mm], width: 3.3 mm) }}
  base = extrude(base_plan, 3 mm)
  sketch lower_plan on xy(2 mm) {{ ring = rect(16 mm, 29 mm, center: [36.5 mm, 0], corner: 2 mm) + circle(r: 14.2 mm, center: [{RM} mm, 0]) }}
  lower = extrude(lower_plan, 5 mm)
  sketch back_plan on xy(2 mm) {{ back = rect(5.5 mm, 29 mm, center: [45.75 mm, 0]) }}
  back = extrude(back_plan, 22 mm)
  sketch upper_plan on xy(17 mm) {{ arm = rect(20 mm, 29 mm, center: [38.5 mm, 0], corner: 2 mm) + circle(r: 14.2 mm, center: [{RM} mm, 0]) }}
  upper = extrude(upper_plan, 7 mm)
  sketch low_pocket_plan on xy(3.25 mm) {{ pocket = circle(d: 25.2 mm, center: [{RM} mm, 0]) }}
  low_pocket = cut(low_pocket_plan, depth: 6 mm, down: false)
  sketch high_pocket_plan on xy(15 mm) {{ pocket = circle(d: 25.2 mm, center: [{RM} mm, 0]) }}
  high_pocket = cut(high_pocket_plan, depth: 5.75 mm, down: false)
  frame low = place(origin: [{RM} mm, 0, 3.25 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame high = place(origin: [{RM} mm, 0, 15.75 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame screw_a = place(origin: [{RB} mm, 19 mm, 3 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame screw_b = place(origin: [{RB} mm, -19 mm, 3 mm], z: [0, 0, 1], x: [1, 0, 0])
''')
# ---- drum. hand = 1: the weight turns it counterclockwise seen from the front
NT=20; ro,ri=31.,28.; tp=[]
for k in range(NT):
    a0=k*360/NT; tp+=[(ri,a0),(ro,a0)]                # ring's radial face at a0 stops a pawl that pushes counterclockwise
# going ccw the outline rises from ri at a0+ to... slope: from ro just before a0 down to ri just after the previous face
ring=[]
for k in range(NT): a0=k*360/NT; ring+=[(ri*math.cos(rad(a0)),ri*math.sin(rad(a0))),(ro*math.cos(rad(a0+360/NT)),ro*math.sin(rad(a0+360/NT)))]
RING=', '.join(f'[{mm(x)}, hand * {mm(y)}]' for x,y in ring)
HAND='  param hand: count = 1 in -1..1 "1 or -1, the way it drives"\n'
part('great_wheel','Great wheel and ratchet','"PETG"','#26272a',PS,HAND+f'''  // Turns freely on two bearings. The drum's pawls push the ring of teeth on top.
  sketch wheel_plan on xy(8.5 mm) {{ teeth = gear(84, module: 1 mm, backlash: 0.2 mm) }}
  wheel = extrude(wheel_plan, 8 mm)
  sketch ring_plan on xy(16.5 mm) {{ ring = circle(r: 35 mm) - polygon([{RING}]) }}
  ring = extrude(ring_plan, 5 mm)
  sketch low_plan on xy(8.5 mm) {{ seat = circle(d: 10.03 mm) }}
  low_seat = cut(low_plan, depth: 3 mm, down: false)
  sketch high_plan on xy(13.5 mm) {{ seat = circle(d: 10.03 mm) }}
  high_seat = cut(high_plan, depth: 3 mm, down: false)
  sketch bore_plan on xy(8 mm) {{ bore = circle(d: 8.5 mm) }}
  bore = cut(bore_plan, depth: 9 mm, down: false)
''')
part('catch_ring','Catch ring','"PETG"','#26272a',PS,HAND+f'''  // Fixed under the front plate. If the drum ever races, its two upper pawls are meant to fly out and stop against these teeth.
  sketch plan on xy {{ ring = circle(r: 35.5 mm) - polygon([{RING}]) }}
  ring = extrude(plan, 4 mm)
  screw_pilots = hole(ring.top, at: ring(center: [0, 0], d: 66.4 mm, count: 3, start: 90 deg), d: 1.8 mm)
''')
PAW=[(-3.4,-2.4),(0,-4),(3.4,-2.4),(4.4,3),(6.4,13.5),(5.36,18.69),(2.94,17.0),(-0.2,12.5),(-3.6,3)]
part('pawl','Pawl','"PETG"','#26272a',PS,HAND+f'''  // Pivots at the origin. The ratchet has two, held out by springs. The catch has two, held in by small springs.
  sketch plan on xy {{ arm = polygon([{', '.join(f'[{mm(x)}, hand * {mm(y)}]' for x,y in PAW)}], corner: 0.2 mm) }}
  arm = extrude(plan, 3.6 mm)
  pivot = hole(arm.top, at: [0, 0], d: 3.2 mm, countersink_d: 6.2 mm)
''')
PV=(19.,0.)
part('drum','Cord drum','"PETG"',BLK,PS,f'''  // Barrel for one layer of 0.8 mm cord, with the take-up spring inside. z = 0 is the panel's front.
  sketch floor_plan on xy(22 mm) {{ flange = circle(r: 26 mm) }}
  flange = extrude(floor_plan, 2.5 mm)
  sketch barrel_plan on xy(24 mm) {{ barrel = circle(r: 16 mm) }}
  barrel = extrude(barrel_plan, 11 mm)
  sketch room_plan on barrel.top {{ room = circle(r: 12 mm) }}
  spring_room = cut(room_plan, depth: 9.3 mm)
  sketch seat_plan on xy(22 mm) {{ seat = circle(d: 10.03 mm) }}
  bearing_seat = cut(seat_plan, depth: 3 mm, down: false)
  sketch bore_plan on xy(22 mm) {{ bore = circle(d: 7 mm) }}
  bore = cut(bore_plan, depth: 5 mm, down: false)
  lid_pilots = hole(barrel.top, at: ring(center: [0, 0], d: 28 mm, count: 3, start: 30 deg), d: 1.7 mm, depth: 8 mm)
  frame under = place(origin: [0, 0, 22 mm], z: [0, 0, -1], x: [1, 0, 0])
  pawl_pilots = hole(under, at: [[19 mm, 0], [-19 mm, 0]], d: 2.6 mm)
''')
part('drum_lid','Drum lid','"PETG"',BLK,PS,'''  sketch plan on xy(35 mm) { flange = circle(r: 26 mm) }
  flange = extrude(plan, 3 mm)
  bearing_bore = hole(flange.top, at: [0, 0], d: 10.03 mm)
  screw_holes = hole(flange.top, at: ring(center: [0, 0], d: 28 mm, count: 3, start: 30 deg), d: 2.3 mm, countersink_d: 4 mm)
  pawl_pilots = hole(flange.top, at: [[19 mm, 0], [-19 mm, 0]], d: 2.6 mm)
''')
part('spring_core','Spring core','"PETG"',BLK,PS,'''  // Fixed to the post. The spring's inner end hooks into its slot.
  sketch plan on xy(26 mm) { ring = circle(r: 5.2 mm) - circle(d: 6.05 mm) - rect(3 mm, 0.6 mm, center: [4.6 mm, 0]) }
  ring = extrude(plan, 8.6 mm)
''')
part('takeup_spring','Take-up spring','"301 spring steel" (density: 7900 kg/m3)','#6d7278','bought','''  // rough: drawn as a ring. The real one is a coiled strip, about 2.4 m long.
  designation "Flat spiral spring, 6 × 0.1 mm strip, about 2.4 m, as in a large retractable badge reel"
  sketch plan on xy(27 mm) { coil = circle(r: 11.6 mm) - circle(r: 8.6 mm) }
  coil = extrude(plan, 6 mm)
''')
part('post','Drum post bolt',ST,'#8f959b','bought','''  designation "M6 × 55 mm bolt with a smooth shank, trimmed to 51 mm"
  // z = 0 is the panel's front. The head sits behind the panel.
  sketch plan on xy(-3 mm) { rod = circle(d: 6 mm) }
  rod = extrude(plan, 51.2 mm)
  sketch head_plan on xy(-3 mm) { head = ngon(6, across: 10 mm) }
  head = extrude(head_plan, 2.8 mm, down: true)
''')
part('thin_nut','Thin nut',ST,'#5a5e63','bought','''  designation "M6 thin lock nut, 3.2 mm"
  sketch plan on xy { nut = ngon(6, across: 10 mm) - circle(d: 6 mm) }
  nut = extrude(plan, 3.2 mm)
''')
part('screw','Screw',ST,'#5a5e63','bought','''  param d = 3 mm in 2..5 mm "Thread"
  param length = 6 mm in 3..40 mm "Length"
  designation "M{d:mm} × {length:mm} mm low button head screw"
  sketch rod_plan on xy { rod = circle(d: d) }
  rod = extrude(rod_plan, length, down: true)
  sketch head_plan on xy { head = circle(d: d * 1.85) }
  head = extrude(head_plan, d * 0.45)
''')
part('sunk_screw','Countersunk screw',ST,'#5a5e63','bought','''  param d = 2 mm in 2..3 mm "Thread"
  param length = 8 mm in 4..20 mm "Length"
  designation "M{d:mm} × {length:mm} mm countersunk screw"
  sketch half on xz { half = polygon([[0, 0], [0.95 * d, 0], [d / 2, -0.45 * d], [d / 2, -length], [0, -length]]) }
  body = revolve(half, axis: y)
''')
part('standoff','Standoff',ST,'#5a5e63','bought','''  designation "M4 hex standoff, 42 mm, thread both ends"
  sketch plan on xy { hex = ngon(6, across: 7 mm) - circle(d: 3.3 mm) }
  hex = extrude(plan, 42 mm)
''')
# =============== chassis, one folded sheet. x = u, y = v, z out of the wall
q=lambda p:(p[0]+U0,p[1])
bk=[(k*40.,VC+o) for k in GAPS for o in(9,-9)]; blk=[(U0+o,98.6) for o in(-9,9)]
hold=[]
for h,(a1,a2) in zip(HH,MAG):
    for a in(a1,a2):
        for s in(19.,-19.): c,sn=math.cos(rad(a)),math.sin(rad(a)); hold.append((U0+h[0]+43*c-s*sn,h[1]+43*sn+s*c))
WS=[(-458.,56.),(-458.,-56.),(458.,56.),(458.,-56.)]
up=(1,0) if H else (0,1)
key='\n'.join(f'  key_{i} = cut(key_plan_{i})' for i in range(4)); keyp='\n'.join(f'  sketch key_plan_{i} on xy(9 mm) {{ key = circle(d: 11 mm, center: {pt((x-10*up[0],y-10*up[1]))}) + slot(from: {pt((x-10*up[0],y-10*up[1]))}, to: {pt((x,y))}, width: 5.4 mm) }}' for i,(x,y) in enumerate(WS))
flg=f'rect({2*HL} mm, 48 mm, center: [0, 30 mm]) + repeat(rect(8.6 mm, 9 mm), at: {pts([(u,57.) for u in us])}) + repeat(circle(r: 4.3 mm), at: {pts([(u,Z0) for u in us])}) - repeat(circle(d: 6.02 mm), at: {pts([(u,Z0) for u in us])})'
cordslot='' if H else f'''  // The cord leaves here.
  sketch slot_plan on xz(109 mm) {{ gap = slot(from: {pt((U0+D[0]-RD,30.))}, to: {pt((U0+D[0]-RD,49.))}, width: 8 mm) }}
  cord_gap = cut(slot_plan, depth: 6 mm, down: false)
'''
part('chassis','Folded chassis',AL,BLK,'made by laser then bend then coat',f'''  // One 3 mm sheet, folded into a shallow tray. Everything hangs in it, behind the mirrors.
  sketch panel_plan on xy(6 mm) {{ panel = rect({2*HL} mm, 216 mm) }}
  panel = extrude(panel_plan, 3 mm)
  sketch near_plan on xz({f(RV)} mm) {{ flange = {flg} }}
  near_flange = extrude(near_plan, 3 mm)
  sketch far_plan on xz({f(-RV-3)} mm) {{ flange = {flg} }}
  far_flange = extrude(far_plan, 3 mm)
  arbor_seats = hole(panel.top, at: {pts([q(p) for p in(A,B,*GG)])}, d: 8.02 mm)
  disc_seats = hole(panel.top, at: {pts([q(p) for p in HH])}, d: 6.02 mm)
  post_hole = hole(panel.top, at: {pt(q(D))}, d: 6.05 mm)
  standoff_holes = hole(panel.top, at: {pts([q(p) for p in STAND])}, d: 4.3 mm)
  bracket_holes = hole(panel.top, at: {pts(bk+blk)}, d: 3.3 mm)
  holder_taps = hole(panel.top, at: {pts(hold)}, thread: "M3")
{keyp}
{key}
{cordslot}''')
def hull(P):
    P=sorted(set(P)); c=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); R=[]
    for S in(P,P[::-1]):
        r=[]
        for p in S:
            while len(r)>1 and c(r[-2],r[-1],p)<=0: r.pop()
            r.append(p)
        R+=r[:-1]
    return R
F=[(p[0]+10*math.cos(a*pi/4),p[1]+min(9 if p[1]>50 else 10,10)*math.sin(a*pi/4)) for p in(*STAND,A,*GG,*HH) for a in range(8)]; F=[(x,min(y,67.)) for x,y in F]
ringp=[(D[0]+33.2*math.cos(rad(90+120*k)),D[1]+33.2*math.sin(rad(90+120*k))) for k in range(3)]
part('front_plate','Movement front plate',AL,BLK,'made by laser then coat',f'''  // z = 0 is its back. Same place marks as the chassis, relative to the camshaft pinion.
  sketch plan on xy {{ plate = polygon({pts(hull(F))}, corner: 4 mm) }}
  plate = extrude(plan, 3 mm)
  arbor_seats = hole(plate.top, at: {pts([A,*GG])}, d: 8.02 mm)
  disc_seats = hole(plate.top, at: {pts(HH)}, d: 6.02 mm)
  post_hole = hole(plate.top, at: {pt(D)}, d: 6.05 mm)
  standoff_holes = hole(plate.top, at: {pts(STAND)}, d: 4.3 mm)
  ring_holes = hole(plate.top, at: {pts(ringp)}, d: 2.3 mm)
''')
part('bevel_block','Bevel bearing block','"PETG"',BLK,PS,f'''  // Holds the top of the camshaft pinion's arbor, under the camshaft. Origin on that arbor, z = 0 on the panel.
  sketch leg_plan on xy {{ leg = rect(28 mm, 10.6 mm, center: [0, 14.7 mm]) }}
  leg = extrude(leg_plan, 10 mm)
  sketch arm_plan on xy(6.9 mm) {{ arm = rect(16 mm, 27 mm, center: [0, 6.5 mm], corner: 3 mm) }}
  arm = extrude(arm_plan, 3.1 mm)
  bearing_seat = hole(arm.top, at: [0, 0], d: 8.03 mm)
  frame under = place(origin: [0, 0, 0], z: [0, 0, -1], x: [1, 0, 0])
  pilots = hole(under, at: [[-9 mm, -14.6 mm], [9 mm, -14.6 mm]], d: 2.6 mm, depth: 8.5 mm)
''')
part('wall_pad','Wall pad','"PETG"',BLK,PR,'''  // Keeps the tray 6 mm off the wall, so it floats and the bolt heads clear.
  sketch plan on xy { pad = circle(d: 26 mm) - slot(from: [0, 0], to: [-13 mm, 0], width: 11 mm) }
  pad = extrude(plan, 6 mm)
''')
part('wall_screw','Wall screw',ST,'#5a5e63','bought','''  designation "5 × 60 mm pan head wood screw, into a stud or a rated wall plug"
  // Drawn from the wall outward.
  sketch rod_plan on xy { rod = circle(d: 5 mm) }
  rod = extrude(rod_plan, 9.3 mm)
  sketch head_plan on xy(9.2 mm) { head = circle(d: 9.5 mm) }
  head = extrude(head_plan, 3 mm)
''')
# =============== weight
WL=320.; WR=29.
part('weight','Weight','"360 brass"','#d0a548','made by turn then grind\n  or made by turn then grind, material "304 stainless"',f'''  // Turned from 60 mm bar and polished. It hangs from the cord's knot inside its neck.
  sketch half on xz {{ half = path([0, 0], line([4.5 mm, 0]), line([4.5 mm, -5 mm]), spline([[9 mm, -18 mm], [20 mm, -52 mm], [27 mm, -102 mm], [{WR} mm, -165 mm], [28.6 mm, -228 mm], [24 mm, -276 mm], [13.5 mm, -307 mm], [0, {-WL} mm]])) }}
  body = revolve(half, axis: y)
  cord_hole = hole(body.top, at: [0, 0], d: 1.6 mm, depth: 12 mm)
'''.replace('cord_hole = hole(body.top','frame crown = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])\n  cord_hole = hole(crown'))
part('cord','Cord','"Dyneema" (density: 970 kg/m3)','#26272a','bought','''  // rough: drawn straight. Its turns on the drum are left out.
  designation "Braided Dyneema cord, 0.8 mm, black, rated 900 N or more, 2 m"
  param length = 300 mm in 50..1600 mm "Hanging length"
  sketch plan on xy { line = circle(d: 0.8 mm) }
  line = extrude(plan, length, down: true)
''')
