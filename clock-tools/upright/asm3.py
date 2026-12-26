from gen3 import *
L=[]; a=L.append; nf=[0]; BOM={}
W=lambda u,v,z:(u,-z,v+HC); Dm=lambda u,v,z:(u,-z,v)
vec=lambda d:'['+', '.join(f'{x:.7f}'.rstrip('0').rstrip('.') if abs(x)>1e-9 else '0' for x in Dm(*d))+']'
UU,VV,ZZ=(1,0,0),(0,1,0),(0,0,1); neg=lambda d:tuple(-x for x in d)
def fr(o,z=ZZ,x=UU): nf[0]+=1; a(f"  frame f{nf[0]} = place(origin: {pt(W(*o))}, z: {vec(z)}, x: {vec(x)})"); return f'f{nf[0]}'
def use(n,p,args=''): a(f'  use {n} = part("{p}.part"{args})'); BOM[(p,args if p in SIZED else '')]=BOM.get((p,args if p in SIZED else ''),0)+1
SIZED=('pin','bolt','nut','washer','screw','sunk_screw','disc_hub','governor')
def fix(n,a_,b=None,off=''): a(f'  joint {n}_on = fixed({a_}, {b or n+".seat"}, same_way: true{off})')
OFF=lambda z=0,ang=0,x=0,y=0,flip=False:f", offset_a: place(origin: {pt((x,y,z))}, z: [0, 0, {-1 if flip else 1}], x: [{math.cos(rad(ang)):.7f}, {math.sin(rad(ang)):.7f}, 0])"
def thr(s,p): a(f'  fit t{len(L)} = threaded({s}, {p})')
FALL=2*pi*RD/36; TRAV=960.; TURNS=TRAV/FALL
PSI=[(i*STEP)%360 for i in range(N)]
START=TURNS/2*360 if len(sys.argv)<2 else float(sys.argv[1])
name='Aurora, vertical slats'
xcord=U0+D[0]-RD
los=[min(edge(u-SW/2)[0],edge(u+SW/2)[0]) for u in us if abs(u-xcord)<30+SW/2]; VW=min(min(los)-9+26,-122-132.5)     # weight's body starts 9 mm under the mirrors
TIP=110.; clr=2.
if __name__=='__main__':
    a(f'''partdown 3
assembly "{name}" {{
  // The wall is y = 0 and the floor is z = 0. Slats stand upright, side by side, and swing left and right.
  param wave = {f(START)} deg in 0..{f(TURNS*360)} deg "Camshaft turn since winding"
  let fallen = wave / 360 deg * {f(FALL)} mm''')
    use('base','base'); fix('base',fr((U0,0,9)))
    for s,v in(('top',109.4),('low',-109.4)):
        use('rail_'+s,'rail'); fix('rail_'+s,fr((0,v,19)))
        for e,u in(('a',-484),('b',484)):
            n=f'foot_{s}_{e}'; use(n,'foot'); fix(n,fr((u,v,0),ZZ,UU if v>0 else neg(UU)))
            use(n+'_screw','screw',', length: 8 mm'); fix(n+'_screw',fr((u,v,4),neg(ZZ))); use(n+'_nut','t_nut'); fix(n+'_nut',fr((u,v,9),neg(ZZ))); thr(n+'_screw',n+'_nut')
            use(n+'_wall','wall_screw'); fix(n+'_wall',fr((u,v+(-13 if v>0 else 31),0)))
        for k,(c,p) in enumerate(((-10,'comb_6'),(-4,'comb_6'),(0,'comb_2'),(4,'comb_6'),(10,'comb_6'))):
            n=f'comb_{s}_{k+1}'; use(n,p); fix(n,fr((c*P,v,29),ZZ,UU if v>0 else neg(UU)))
            for j,q in enumerate((-2,2) if p=='comb_6' else (0,)):
                m=f'{n}_{j+1}'; use(m+'s','screw',', length: 8 mm'); fix(m+'s',fr(((c+q)*P,v,34))); use(m+'n','t_nut'); fix(m+'n',fr(((c+q)*P,v,29))); thr(m+'s',m+'n')
    cam0=fr((0,VC,ZC),UU,ZZ); use('cam_rod','cam_rod')
    a(f'  joint cam = revolute({cam0}, cam_rod.seat, same_way: true, limit: 0..{f(TURNS*360)} deg, at: wave)')
    for i,u in enumerate(us):
        n=f's{i+1}'; la,ha=edge(u-SW/2); lb,hb=edge(u+SW/2); g=f', lo_a: {f(round(la,1))} mm, lo_b: {f(round(lb,1))} mm, hi_a: {f(round(ha,1))} mm, hi_b: {f(round(hb,1))} mm'
        a(f'  // Slat {i+1}\n  let k{i+1} = tan({f(BETA)} deg) * cos(wave + {f(PSI[i])} deg)\n  let t{i+1} = asin(k{i+1} * {f((D_+TR)/D_)} / sqrt(1 + k{i+1} * k{i+1})) - atan(k{i+1})')
        use(n,'slat_core'); a(f'  joint tilt{i+1} = revolute({fr((u,0,Z0),neg(VV),UU)}, {n}.pivot, same_way: true, limit: -25..25 deg, at: t{i+1})')
        for e,near,far,y,an in(('t',round(ha,1)-TIP,round(hb,1)-TIP,TIP,0),('b',-round(lb,1)-TIP,-round(la,1)-TIP,-TIP,180)):
            m=min(near,far); rb=m-3; full=rb>21
            use(f'tip_{i+1}{e}','slat_tip' if full else 'slat_stub',f', near: {f(near)} mm, far: {f(far)} mm'+(f', rib: {f(rb)} mm' if full else '')); fix(f'tip_{i+1}{e}',n+'.seat',None,OFF(0,an,0,y))
            use(f'splice_{i+1}{e}','splice'); fix(f'splice_{i+1}{e}',n+'.seat',None,OFF(0,an,0,y))
        use(f'mirror_{i+1}','mirror',g); fix(f'mirror_{i+1}',n+'.seat'); use(f'tape_{i+1}','tape',g); fix(f'tape_{i+1}',n+'.seat')
        use(f'ball_{i+1}','ball_stud'); fix(f'ball_{i+1}',n+'.seat',None,OFF(0,0,0,VC)); thr(f'ball_{i+1}',n)
        for s,sg in(('t',1),('b',-1)):
            use(f'pin_{i+1}{s}','pin',', d: 3 mm, length: 12 mm'); fix(f'pin_{i+1}{s}',f'{n}.{"top" if sg>0 else "low"}_end',None,OFF(-9))
            use(f'bearing_{i+1}{s}','bearing_3'); fix(f'bearing_{i+1}{s}',fr((u,sg*SEAT,Z0),VV if sg>0 else neg(VV),UU))
        ps=PSI[i]
        use(f'cam_{i+1}a','cam_half'); fix(f'cam_{i+1}a','cam_rod.seat',None,OFF(u,ps)); use(f'cam_{i+1}b','cam_half'); fix(f'cam_{i+1}b','cam_rod.seat',f'cam_{i+1}b.turned',OFF(u,ps))
        for h in 'a': use(f'camscrew_{i+1}{h}','grub'); fix(f'camscrew_{i+1}{h}',f'cam_{i+1}{h}.lock'); use(f'camnut_{i+1}{h}','nut'); fix(f'camnut_{i+1}{h}',f'cam_{i+1}{h}.nut_seat'); thr(f'camscrew_{i+1}{h}',f'camnut_{i+1}{h}')
    for i in range(N-1):
        k=i-12; n='bevel_spacer' if k==-4 else f'gap_{i+1}'; use(n,'bevel_spacer' if k==-4 else 'spacer'); fix(n,'cam_rod.seat',None,OFF(k*P,PSI[i]+180))
        if k in(-7,-1,1,7):
            r='_right' if k in(1,7) else ''; m=f'arm_{i+1}'; use(m,'arm'+r); fix(m,fr((k*P,109.4,29))); use(m+'_ring','bearing_12'); fix(m+'_ring',m+'.ring_seat')
            uo=k*P+(3.4 if not r else -3.4); use(m+'_s','screw',', length: 8 mm'); fix(m+'_s',fr((uo,109.4,34))); use(m+'_n','t_nut'); fix(m+'_n',fr((uo,109.4,29))); thr(m+'_s',m+'_n')
    # movement, on the base's front
    dg=lambda p,q:math.degrees(math.atan2(q[1]-p[1],q[0]-p[0])); mesh=lambda x,za,zb,t:(180-180/zb+t*(1+za/zb)-x*za/zb)%360
    aA=0.; aD=mesh(aA,14,84,dg(A,D)); aB=mesh(aA,84,14,dg(A,B)); aG=[mesh(aA,84,12,dg(A,g)) for g in GG]; aH=[mesh(x,78,12,dg(g,h)) for x,g,h in zip(aG,GG,HH)]
    RATE={'bevel_gear':1.,'second_wheel':-1/6,'governor':7/6,'disc_foot':-7/6*6.5}
    def turn(n,p,at,r,a0,args='',z=0):
        use(n,p,args); a(f'  joint turn_{n} = revolute({fr((at[0]+U0,at[1],9+z))}, {n}.seat, same_way: true, follows: cam, ratio: {r:.10f}, at: {f(a0)} deg {"+" if r>0 else "-"} wave * {abs(r):.10f})')
    st=360/14; tw=((PSI[8]+180)%st+st/2-aB)%st; tw=tw-st if tw>st/2 else tw
    turn('bevel_gear','bevel_gear',B,1,aB,f', twist: {f(tw)} deg'); turn('second_wheel','second_wheel',A,-1/6,aA)
    def pin(n,at,z,l): use(n,'pin',f', d: 4 mm, length: {l} mm'); fix(n,fr((at[0]+U0,at[1],9+z)))
    def seat(n,at,up): use(n,'bearing_4'); fix(n,fr((at[0]+U0,at[1],9+(ZF if up else .45 if n=='ring_al' else 0)),ZZ if up else neg(ZZ)))
    def child(n,p,par,args='',z=0): use(n,p,args); fix(n,par+'.seat',None,OFF(z))
    pin('pin_b',B,-7.9,20); child('pin_a','pin','second_wheel',', d: 4 mm, length: 50 mm',-3.3); seat('ring_al',A,0); seat('ring_au',A,1)
    for k in(0,1): use(f'ring_b{k+1}','bearing_4'); fix(f'ring_b{k+1}','bevel_gear.seat',None,OFF(.6+3*k))
    for j in(0,1):
        s=str(j+1); turn('governor_'+s,'governor',GG[j],7/6,aG[j],f', rise: {f(WZ[j])} mm'); child('pin_g'+s,'pin','governor_'+s,', d: 4 mm, length: 50 mm',-3.3); seat('ring_g'+s+'l',GG[j],0); seat('ring_g'+s+'u',GG[j],1)
        turn('disc_foot_'+s,'disc_foot',HH[j],-7/6*6.5,aH[j]); q='disc_foot_'+s; child('disc_'+s,'disc',q,'',9.25); child('disc_hub_'+s,'disc_hub',q,f', rise: {f(WZ[j]-1-12.25)} mm',12.25)
        child('pin_h'+s+'l','pin',q,', d: 4 mm, length: 12 mm',-3.6); child('pin_h'+s+'u','pin',q,', d: 4 mm, length: 30 mm',16.4); seat('ring_h'+s+'l',HH[j],0); seat('ring_h'+s+'u',HH[j],1)
        for k,an in enumerate(MAG[j]):
            n=f'holder_{s}{"ab"[k]}'; c,sn=math.cos(rad(an)),math.sin(rad(an)); use(n,'magnet_holder'); fix(n,fr((HH[j][0]+U0,HH[j][1],9),ZZ,(c,sn,0)))
            for m in('low','high'): use(f'magnet_{s}{"ab"[k]}_{m}','magnet'); fix(f'magnet_{s}{"ab"[k]}_{m}',f'{n}.{m}')
            for b_ in 'ab': x=f'{n}_{b_}'; use(x+'s','screw',', d: 3 mm, length: 10 mm'); fix(x+'s',f'{n}.screw_{b_}')
    for k,p in enumerate(hold): use(f'hold_nut_{k+1}','nut'); fix(f'hold_nut_{k+1}',fr((p[0]+U0,p[1],9-6.45))); thr(f'holder_{k//4+1}{"ab"[k//2%2]}_{"ab"[k%2]}s',f'hold_nut_{k+1}')
    for k,p in enumerate(COL): use(f'post_screw_{k+1}','sunk_screw',', length: 40 mm'); fix(f'post_screw_{k+1}',fr((p[0]+U0,p[1],9+ZF+FP))); use(f'post_nut_{k+1}','nut',', d: 4 mm, across: 7 mm, high: 3.2 mm'); fix(f'post_nut_{k+1}',fr((p[0]+U0,p[1],9+9.15),ZZ,VV)); thr(f'post_screw_{k+1}',f'post_nut_{k+1}')
    for k,p in enumerate(RAILS): use(f'rail_screw_{k+1}','screw',', length: 8 mm'); fix(f'rail_screw_{k+1}',fr((p[0]+U0,p[1],4),neg(ZZ))); use(f'rail_nut_{k+1}','t_nut'); fix(f'rail_nut_{k+1}',fr((p[0]+U0,p[1],9),neg(ZZ))); thr(f'rail_screw_{k+1}',f'rail_nut_{k+1}')
    for k,p in enumerate(WALL): use(f'main_wall_{k+1}','wall_screw'); fix(f'main_wall_{k+1}',fr((p[0]+U0,p[1],0)))
    for x in 'ab': use('guide_'+x,'pin',', d: 4 mm, length: 20 mm'); fix('guide_'+x,'base.guide_'+x)
    use('front_plate','front_plate'); fix('front_plate',fr((U0,0,9+ZF)))
    # drum and its post
    ax=fr((D[0]+U0,D[1],9)); use('post','bolt',', length: 50 mm'); fix('post',ax,None,OFF(-3.4))
    use('post_washer','washer',', d: 5 mm, outside: 10 mm, high: 1 mm'); fix('post_washer',ax,None,OFF(1.85))
    for k,z in((1,2.85),(2,10.85)): use(f'post_lock_{k}','nut',', d: 5 mm, across: 8 mm, high: 4 mm'); fix(f'post_lock_{k}',ax,None,OFF(z)); thr('post',f'post_lock_{k}')
    use('drum_bearing_1','bearing_5'); fix('drum_bearing_1',ax,None,OFF(6.85)); use('drum_bearing_2','bearing_5'); fix('drum_bearing_2',ax,None,OFF(36.45))
    use('spring_core','spring_core'); fix('spring_core',ax); use('takeup_spring','takeup_spring'); fix('takeup_spring',ax)
    use('great_wheel','great_wheel'); a(f'  joint turn_great = revolute({ax}, great_wheel.seat, same_way: true, follows: cam, ratio: {1/36:.10f}, at: {f(aD)} deg + wave / 36)')
    use('drum','drum'); a(f'  joint turn_drum = revolute({ax}, drum.seat, same_way: true, follows: cam, ratio: {1/36:.10f}, at: {f((aD-al-.3)%360)} deg + wave / 36)')
    use('drum_lid','drum_lid'); fix('drum_lid','drum.seat')
    CS=float(os.environ.get('CS','17'))
    for k,an in enumerate((0,180)):
        s=str(k+1); c=lambda q,r=PV:(r*math.cos(rad(q)),r*math.sin(rad(q))); x,y=c(an); x2,y2=c(an+90)
        use('ratchet_pawl_'+s,'pawl'); a(f'  joint ratchet_{s} = revolute(drum.seat, ratchet_pawl_{s}.seat, same_way: true, limit: -40..40 deg, at: 0 deg{OFF(9.65,an,x,y)})')
        use('catch_pawl_'+s,'pawl'); a(f'  joint catch_{s} = revolute(drum.seat, catch_pawl_{s}.seat, same_way: true, limit: -40..40 deg, at: {f(CS)} deg{OFF(39.65,an+90,x2,y2)})')
        for w,X,Y,zb,zn,fl in(('ratchet',x,y,9.5,37.1,1),('catch',x2,y2,43.5,13.5,0)):
            use(f'{w}_bush_{s}','bush'); fix(f'{w}_bush_{s}','drum.seat',None,OFF(9.5 if fl else 39.5,0,X,Y))
            use(f'{w}_bolt_{s}','screw',', d: 3 mm, length: 30 mm'); fix(f'{w}_bolt_{s}','drum.seat',None,OFF(zb,0,X,Y,flip=bool(fl))); use(f'{w}_nut_{s}','nut'); fix(f'{w}_nut_{s}','drum.seat',None,OFF(zn,0,X,Y)); thr(f'{w}_bolt_{s}',f'{w}_nut_{s}')
        use('catch_bob_'+s,'nut',', d: 4 mm, across: 7 mm, high: 3.2 mm'); fix('catch_bob_'+s,f'catch_pawl_{s}.nut_seat')
        def spring(n,p,q,z,an): # p, q in the pivots' own turned frame
            r=lambda t:cr(*t,an); p,q=r(p),r(q); Ls=math.dist(p,q); use(n,'pawl_spring',f', length: {f(Ls)} mm'); d_=((q[0]-p[0])/Ls,(q[1]-p[1])/Ls)
            a(f'  joint {n}_on = fixed(drum.seat, {n}.along, same_way: true, offset_a: place(origin: {pt((*p,z))}, z: [{d_[0]:.7f}, {d_[1]:.7f}, 0], x: [0, 0, 1]))')
        if os.environ.get('SPR','1')=='1':
            h=cr(-2.8,3.6,CS); i_=.25
            for w,p,q,z,aa in(('ratchet',(PV-.6,-7.4),PEGR,11.5,an),('catch',(PV+h[0],h[1]),PEGC[0],41.5,an+90)):
                Ls=math.dist(p,q); e=((q[0]-p[0])/Ls,(q[1]-p[1])/Ls); spring(f'{w}_spring_{s}',(p[0]+e[0]*(3.4 if w=='ratchet' else 5.6),p[1]+e[1]*(3.4 if w=='ratchet' else 5.6)),(q[0]-e[0]*1.6,q[1]-e[1]*1.6),z,aa)
    use('knot_washer','washer',', d: 3 mm, outside: 7 mm, high: 0.5 mm'); fix('knot_washer','drum.washer_seat')
    # cord and weight
    zc=9+29.; top=D[1]-5; w=W(xcord,top,zc)
    nf[0]+=1; a(f'  frame hang = place(origin: {pt(w)}, z: [0, 0, 1], x: [1, 0, 0])\n  frame drop = place(origin: {pt((w[0],w[1],HC+VW))}, z: [0, 0, -1], x: [0, 1, 0])')
    use('cord','cord',f', length: {f(top-VW-132.5)} mm + fallen'); fix('cord','hang')
    use('weight','weight'); a(f'  joint fall = prismatic(drop, weight.flip, same_way: true, follows: cam, per_turn: {f(FALL)} mm, at: fallen)'); use('shackle','shackle'); fix('shackle','weight.seat',None,OFF(1.7)); use('leader','leader'); fix('leader','weight.seat',None,OFF(1.4,90))
    a('}')
    if os.environ.get('SUB'):
        import shutil
        O2=os.environ['SUB']; os.makedirs(O2,exist_ok=True); [shutil.copy(O+x,O2) for x in os.listdir(O) if x.endswith('.part.txt') or x in('manifest.txt','printer.txt')]
        n0=os.environ.get('DROP',r'(s\d+|(tip|splice|mirror|tape|ball|pin|bearing|cam|camscrew|camnut|gap)_\d+[abt]?|(comb|foot)_\w+)')
        bad=re.compile(rf'  (use {n0} =|joint (tilt\d+|{n0}_on) =|let [kt]\d+ =|fit \w+ = threaded\({n0},)'); K=[x for x in L if not any(bad.match('  '+y.strip()) for y in x.split('\n'))]
        open(O2+'/main.asm.txt','w').write('\n'.join(K)+'\n'); print('sub',len(K)); sys.exit()
    open(O+'main.asm.txt','w').write('\n'.join(L)+'\n')
    open(O+'printer.txt','w').write('{"name": "FLSUN T1 Pro", "bed": ["260 mm", "260 mm", "330 mm"]}\n')
    d=json.load(open('old/v_project/design.json')); d.pop('safetyCheck',None); d['suggest'][2]['about']='Print, order, glue and hang it'; json.dump(d,open(O+'design.json','w'),indent=1)
    json.dump([[*k,n] for k,n in BOM.items()],open('bom.json','w'),indent=0)
    print(len(L),'lines, bodies',sum(BOM.values()),'turns %.1f fall/turn %.3f'%(TURNS,FALL),'weight eye',W(xcord,VW,zc),'bottom wound %.0f, down %.0f'%(HC+VW-271,HC+VW-271-TRAV))
