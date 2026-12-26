from gen import *
L=[]; a=L.append; nf=[0]
W=(lambda u,v,z:(-v,-z,u+HC)) if H else (lambda u,v,z:(u,-z,v+HC))
Dm=(lambda u,v,z:(-v,-z,u)) if H else (lambda u,v,z:(u,-z,v))
vec=lambda d:'['+', '.join(f'{x:.7f}'.rstrip('0').rstrip('.') if abs(x)>1e-9 else '0' for x in Dm(*d))+']'
UU,VV,ZZ=(1,0,0),(0,1,0),(0,0,1); neg=lambda d:tuple(-x for x in d)
def fr(o,z=ZZ,x=UU): nf[0]+=1; a(f"  frame f{nf[0]} = place(origin: {pt(W(*o))}, z: {vec(z)}, x: {vec(x)})"); return f'f{nf[0]}'
def use(n,p,args=''): a(f'  use {n} = part("{p}.part"{args})')
def fix(n,a_,b=None,off=''): a(f'  joint {n}_on = fixed({a_}, {b or n+".seat"}, same_way: true{off})')
OFF=lambda z=0,ang=0,x=0,y=0,flip=False:f", offset_a: place(origin: {pt((x,y,z))}, z: [0, 0, {-1 if flip else 1}], x: [{math.cos(rad(ang)):.7f}, {math.sin(rad(ang)):.7f}, 0])"
def thr(s,p): a(f'  fit t{len(L)} = threaded({s}, {p})')
FALL=2*pi*RD/36; TRAV=754. if H else 1035.; TURNS=TRAV/FALL; C0=(HL+5+20-(-(U0+D[0]))-0) if 0 else ((U0+D[0])-(-536.) if H else RD+205.)
NEED=json.load(open('need.json')); PSI=[(i*STEP)%360 for i in range(N)]
START=TURNS/2*360 if len(sys.argv)<3 else float(sys.argv[2])
name='Aurora, horizontal slats' if H else 'Aurora, vertical slats'
if __name__=='__main__':
    a(f'''partdown 3
assembly "{name}" {{
  // The wall is y = 0 and the floor is z = 0. {"Slats lie flat, stacked up the wall, and tip up and down." if H else "Slats stand upright, side by side, and swing left and right."}
  param wave = {f(START)} deg in 0..{f(TURNS*360)} deg "Camshaft turn since winding"
  let fallen = wave / 360 deg * {f(FALL)} mm''')
    use('chassis','chassis'); fix('chassis',fr((0,0,0)))
    cam0=fr((0,VC,ZC),UU,ZZ); use('hex_bar','hex_bar'); lim=(f'-{f(TURNS*360)}..0' if H else f'0..{f(TURNS*360)}')
    a(f'  joint cam = revolute({cam0}, hex_bar.seat, same_way: true, limit: {lim} deg, at: {"-" if H else ""}wave)')
    # slats
    for i,u in enumerate(us):
        n=f's{i+1}'; la,ha=edge(u-SW/2); lb,hb=edge(u+SW/2)
        a(f'  // Slat {i+1}, {min(-la-0+ha,1e9):.0f} mm')
        a(f'  let k{i+1} = tan({f(BETA)} deg) * cos({"-" if H else ""}wave + {f(PSI[i])} deg)\n  let t{i+1} = asin(k{i+1} * {f((D_+TR)/D_)} / sqrt(1 + k{i+1} * k{i+1})) - atan(k{i+1})')
        use(n,'slat',f', lo_a: {f(round(la,1))} mm, lo_b: {f(round(lb,1))} mm, hi_a: {f(round(ha,1))} mm, hi_b: {f(round(hb,1))} mm')
        a(f'  joint tilt{i+1} = revolute({fr((u,0,Z0),neg(VV),UU)}, {n}.pivot, same_way: true, limit: -25..25 deg, at: t{i+1})')
        for p,q_ in(('axle','axle'),('clip','clip'),('lever','lever_clip'),('ball','ball_stud')): use(f'{p}_{i+1}',q_); fix(f'{p}_{i+1}',n+'.seat')
        if 1: a(f'  joint ballpos_{i+1} = fixed({n}.seat, ball_{i+1}.seat, same_way: true{OFF(0,0,0,VC)})'); L[-2:]=[x for x in L[-2:] if not x.startswith(f'  joint ball_{i+1}_on')]
        L[:]=[x for x in L if not x.startswith(f'  joint ball_{i+1}_on')]
        use(f'tape_{i+1}a','tape'); fix(f'tape_{i+1}a',n+'.seat'); use(f'tape_{i+1}b','tape',', from_y: 77.8 mm, length: 26 mm'); fix(f'tape_{i+1}b',n+'.seat')
        for s,c in(('a',f'clip_{i+1}'),('b',f'lever_{i+1}')): use(f'grub_{i+1}{s}','grub'); fix(f'grub_{i+1}{s}',c+'.grub'); thr(f'grub_{i+1}{s}',c)
        thr(f'ball_{i+1}',f'lever_{i+1}')
        for s,v,z in(('a',-RV,neg(VV)),('b',RV,VV)): use(f'bearing_{i+1}{s}','bearing_3'); fix(f'bearing_{i+1}{s}',fr((u,v,Z0),z,UU))
        if H:
            pass
            e=i in(0,25); need=NEED[i]; sm=.394e-3*1; best=(9,)
            for LS in(25,35):
                for k in(1,2):
                    base_=LS*sm*(3+LS/2); lo,hi=10.2+3.25*k,3+LS-3.25*k; c=(need-base_)/(k*.0049); c2=min(max(c,lo),hi); best=min(best,(round(abs(c-c2)*k,2),LS,k,c2))
            _,LS,k,c2=(0,12,0,0) if e else best
            use(f'tail_{i+1}','grub',f', d: 8 mm, length: {LS} mm'); fix(f'tail_{i+1}',n+'.seat',None,OFF(-16 if e else -3-LS,0,0,-96.5)); thr(f'tail_{i+1}',f'clip_{i+1}')
            if e: use(f'nut_{i+1}a','balance_block'); fix(f'nut_{i+1}a',n+'.seat',None,OFF(-16,0,0,-96.5)); thr(f'tail_{i+1}',f'nut_{i+1}a')
            for q_ in range(k): nn=f'nut_{i+1}'+'ab'[q_]; use(nn,'balance_nut'); fix(nn,n+'.seat',None,OFF(-c2-3.25*k+6.5*q_,0,0,-96.5)); thr(f'tail_{i+1}',nn)
        ps=PSI[i]
        use(f'cam_{i+1}a','cam_half',f', angle: {f((-ps)%60)} deg'); fix(f'cam_{i+1}a','hex_bar.seat',None,OFF(u,ps)); use(f'cam_{i+1}b','cam_half',f', angle: {f(ps%60)} deg'); fix(f'cam_{i+1}b','hex_bar.seat',f'cam_{i+1}b.turned',OFF(u,ps))
    for k in range(-12,13):
        n=f'gap_{k+13}'
        if k==K0: continue
        if k in GAPS:
            last=k==GAPS[-1]; use('journal_'+str(k+13),'journal'); fix('journal_'+str(k+13),'hex_bar.seat',None,OFF(k*40,0,flip=not last))
            use('bracket_'+str(k+13),'shaft_bracket'); fix('bracket_'+str(k+13),fr((k*40,VC,9),ZZ,neg(UU) if last else UU)); use('ring_'+str(k+13),'bearing_10'); fix('ring_'+str(k+13),f'bracket_{k+13}.ring_seat')
        else: use(n,'cam_spacer'); fix(n,'hex_bar.seat',None,OFF(k*40))
    # bevels
    use('bevel_sleeve','bevel_sleeve'); fix('bevel_sleeve','hex_bar.seat',None,OFF(U0)); use('bevel_shaft','bevel_shaft'); fix('bevel_shaft','hex_bar.seat',None,OFF(U0))
    # arbors: joints follow the cam. angle0 at wave=0
    mesh=lambda x,za,zb,t:(180-180/zb+t*(1+za/zb)-x*za/zb)%360
    aA=0.; aD=mesh(aA,14,84,tAD); aB=mesh(aA,84,14,tAB); aG=[mesh(aA,84,14,t) for t in tG]; aH=[mesh(g,ZG,14,t) for g,t in zip(aG,tH)]
    def turn(n,p,at,z,r,a0,args='',fr_='seat'):
        use(n,p,args); a(f'  joint turn_{n} = revolute({fr((at[0]+U0,at[1],z))}, {n}.{fr_}, same_way: true, follows: cam, ratio: {r:.10f}, at: {f(a0)} deg {"+" if r*SG>0 else "-"} wave * {abs(r):.10f})')
    turn('arbor_b','arbor',B,6.3,1,aB,', length: 23.2 mm'); use('cam_pinion','cam_pinion'); fix('cam_pinion','arbor_b.seat',None,OFF(2.7))
    use('bevel_arbor','bevel_arbor'); fix('bevel_arbor','arbor_b.seat','bevel_arbor.flip',OFF(ZC-6.3,180/14-aB+float(os.environ.get('BO','0')))); use('grub_bevel','grub',', length: 3 mm'); fix('grub_bevel','bevel_arbor.grub'); thr('grub_bevel','bevel_arbor')
    use('bevel_block','bevel_block'); fix('bevel_block',fr((U0,VC,9)))
    turn('arbor_a','arbor',A,6.3,-1/6,aA,', length: 47.4 mm'); use('second_wheel','second_wheel'); fix('second_wheel','arbor_a.seat',None,OFF(2.7)); use('grub_second','grub',', length: 3 mm'); fix('grub_second','second_wheel.grub'); thr('grub_second','second_wheel')
    for j in(0,1):
        s=str(j+1); z=WZ[j]; turn('arbor_g'+s,'arbor',GG[j],6.3,1,aG[j],', length: 47.4 mm'); use('long_pinion_'+s,'long_pinion',f', rise: {f(z-9)} mm'); fix('long_pinion_'+s,f'arbor_g{s}.seat',None,OFF(2.7)); use('grub_g'+s,'grub',', length: 3 mm'); fix('grub_g'+s,f'long_pinion_{s}.grub'); thr('grub_g'+s,'long_pinion_'+s)
        use('governor_wheel_'+s,'governor_wheel'); fix('governor_wheel_'+s,f'arbor_g{s}.seat',None,OFF(z-6.3)); use('sleeve_g'+s,'sleeve',f', length: {f(50.1-z-5.1)} mm, outside: 9 mm'+(', bore: 4.1 mm')); fix('sleeve_g'+s,f'arbor_g{s}.seat',None,OFF(z+5.05-6.3))
        turn('arbor_h'+s,'arbor',HH[j],6.6,-ZG/14,aH[j],', d: 3 mm, length: 47 mm'); r=z-.5-23.5; use('disc_pinion_'+s,'disc_pinion',f', rise: {f(r)} mm'); fix('disc_pinion_'+s,f'arbor_h{s}.seat',None,OFF(23.5-6.6)); use('disc_'+s,'disc'); fix('disc_'+s,f'arbor_h{s}.seat',None,OFF(23.5-6.6))
        for m in range(3): use(f'disc_screw_{s}{m+1}','sunk_screw' if 0 else 'screw',', d: 2 mm, length: 7 mm'); fix(f'disc_screw_{s}{m+1}',f'disc_{s}.seat',f'disc_screw_{s}{m+1}.flip',OFF(-5,0,8.5*math.cos(rad(120*m)),8.5*math.sin(rad(120*m)))); thr(f'disc_screw_{s}{m+1}','disc_pinion_'+s)
        use('sleeve_h'+s+'a','sleeve',', length: 8.4 mm, bore: 3.1 mm, outside: 5 mm'); fix('sleeve_h'+s+'a',f'arbor_h{s}.seat',None,OFF(9.9-6.6)); top=23.5+r+6; use('sleeve_h'+s+'b','sleeve',f', length: {f(50.1-top-.1)} mm, bore: 3.1 mm, outside: 5 mm'); fix('sleeve_h'+s+'b',f'arbor_h{s}.seat',None,OFF(top+.05-6.6))
        for k,an in enumerate(MAG[j]):
            n=f'holder_{s}{"ab"[k]}'; c,sn=math.cos(rad(an)),math.sin(rad(an)); use(n,'magnet_holder'); fix(n,fr((HH[j][0]+U0,HH[j][1],9),ZZ,(c,sn,0)))
            for m in('low','high'): use(f'magnet_{s}{"ab"[k]}_{m}','magnet'); fix(f'magnet_{s}{"ab"[k]}_{m}',f'{n}.{m}')
            for m in 'ab': x=f'{n}_screw_{m}'; use(x,'screw',', length: 5 mm'); fix(x,f'{n}.screw_{m}'); thr(x,'chassis')
    # bearings of the movement
    for n,p,z,zz,b in [(f'seat_{k}l','bearing_4',9,neg(ZZ),q_) for k,q_ in(('a',A),('b',B),('g1',GG[0]),('g2',GG[1]))]+[(f'seat_{k}u','bearing_4',51,ZZ,q_) for k,q_ in(('a',A),('g1',GG[0]),('g2',GG[1]))]+[(f'seat_h{j+1}l','bearing_3',9,neg(ZZ),HH[j]) for j in(0,1)]+[(f'seat_h{j+1}u','bearing_3',51,ZZ,HH[j]) for j in(0,1)]+[('seat_bu','bearing_4',19,neg(ZZ),B)]: use(n,p); fix(n,fr((b[0]+U0,b[1],z),zz,UU))
    # drum
    hd=f', hand: {-SG if 0 else (1 if not H else -1)}'; hn=1 if not H else -1
    ax=fr((D[0]+U0,D[1],9)); use('post','post'); fix('post',ax); use('post_nut','thin_nut'); fix('post_nut',ax,None,OFF(45)); thr('post_nut','post')
    use('great_wheel','great_wheel',hd); a(f'  joint turn_great = revolute({ax}, great_wheel.seat, same_way: true, follows: cam, ratio: {1/36:.10f}, at: {f(aD)} deg {"+" if SG>0 else "-"} wave / 36)')
    a0=18*round((aD)/18)*0+aD-hn*37.8
    use('drum','drum'); a(f'  joint turn_drum = revolute({ax}, drum.seat, same_way: true, follows: cam, ratio: {1/36:.10f}, at: {f(a0)} deg {"+" if SG>0 else "-"} wave / 36)')
    use('drum_lid','drum_lid'); fix('drum_lid','drum.seat')
    for k in range(3): r=rad(30+120*k); use(f'lid_screw_{k+1}','sunk_screw'); fix(f'lid_screw_{k+1}','drum.seat',None,OFF(38,0,14*math.cos(r),14*math.sin(r))); thr(f'lid_screw_{k+1}','drum')
    for k,x in enumerate((19,-19)):
        s=str(k+1); an=0 if k==0 else 180
        use('ratchet_pawl_'+s,'pawl',hd); a(f'  joint ratchet_{s} = revolute(drum.seat, ratchet_pawl_{s}.seat, same_way: true, limit: -40..40 deg, at: {an if 0 else 0} deg{OFF(18.2,an,x,0)})')
        use('ratchet_screw_'+s,'screw',', length: 6 mm'); fix('ratchet_screw_'+s,'drum.seat',f'ratchet_screw_{s}.flip',OFF(18.1,0,x,0)); thr('ratchet_screw_'+s,'drum')
        use('catch_pawl_'+s,'pawl',hd); a(f'  joint catch_{s} = revolute(drum.seat, catch_pawl_{s}.seat, same_way: true, limit: -40..40 deg, at: {hn*17} deg{OFF(38.2,an,x,0)})')
        use('catch_screw_'+s,'sunk_screw',', d: 3 mm, length: 5.5 mm'); fix('catch_screw_'+s,'drum.seat',None,OFF(41.8,0,x,0)); thr('catch_screw_'+s,'drum_lid')
    for n,z in(('bearing_w1',8.5),('bearing_w2',13.5),('bearing_d1',22),('bearing_d2',35)): use(n,'bearing_6'); fix(n,ax,None,OFF(z))
    for n,z,l in(('sleeve_p1',0,8.45),('sleeve_p2',16.55,5.4),('sleeve_p3',38.05,3.9)): use(n,'sleeve',f', bore: 6.1 mm, outside: 8 mm, length: {l} mm'); fix(n,ax,None,OFF(z))
    use('spring_core','spring_core'); fix('spring_core',ax); use('takeup_spring','takeup_spring'); fix('takeup_spring',ax)
    use('catch_ring','catch_ring',hd); fix('catch_ring',ax,None,OFF(38)); use('front_plate','front_plate'); fix('front_plate',fr((U0,0,51)))
    for k in range(3): r=rad(90+120*k); use(f'ring_screw_{k+1}','screw',', d: 2 mm, length: 6 mm'); fix(f'ring_screw_{k+1}',ax,None,OFF(45,0,33.2*math.cos(r),33.2*math.sin(r))); thr(f'ring_screw_{k+1}','catch_ring')
    for k,p in enumerate(STAND):
        s=str(k+1); o=(p[0]+U0,p[1]); use('standoff_'+s,'standoff'); fix('standoff_'+s,fr((*o,9)))
        for e,z,zz in(('l',6,neg(ZZ)),('u',54,ZZ)): n=f'standoff_screw_{s}{e}'; use(n,'screw',', d: 4 mm, length: 8 mm'); fix(n,fr((*o,z),zz,UU)); thr(n,'standoff_'+s)
    for k,(x,y) in enumerate(bk): n=f'bracket_screw_{k+1}'; use(n,'screw',', length: 12 mm'); fix(n,fr((x,y,6),neg(ZZ),UU)); thr(n,f'bracket_{GAPS[k//2]+13}')
    for k,(x,y) in enumerate(blk): n=f'block_screw_{k+1}'; use(n,'screw',', length: 10 mm'); fix(n,fr((x,y,6),neg(ZZ),UU)); thr(n,'bevel_block')
    for k,(x,y) in enumerate(WS): s=str(k+1); use('wall_pad_'+s,'wall_pad'); fix('wall_pad_'+s,fr((x,y,0),ZZ,(*up,0))); use('wall_screw_'+s,'wall_screw'); fix('wall_screw_'+s,fr((x,y,0)))
    # cord and weight. weights hang along the world's -z
    co=(U0+D[0],D[1]+(-RD if H else 0),39.8) if H else (U0+D[0]-RD,D[1],39.8); w=W(*co)
    nf[0]+=1; a(f'  frame hang = place(origin: {pt(w)}, z: [0, 0, 1], x: [1, 0, 0])\n  frame drop = place(origin: {pt((w[0],w[1],w[2]-C0))}, z: [0, 0, -1], x: [1, 0, 0])')
    use('cord','cord',f', length: {f(C0+8)} mm + fallen'); fix('cord','hang')
    use('weight','weight'); a(f'  joint fall = prismatic(drop, weight.flip, same_way: true, follows: cam, per_turn: {f(FALL*SG)} mm, at: fallen)')
    a('}')
    if os.environ.get('SUB'):                                # movement alone, for fast checks: drop slats, cams and what hangs on them
        import shutil
        O2=os.environ['SUB']; os.makedirs(O2,exist_ok=True); [shutil.copy(O+x,O2) for x in os.listdir(O) if x.endswith('.part.txt') or x in('manifest.txt','printer.txt')]
        n0=r'(s\d+|(axle|clip|lever|ball|tape|grub|bearing|tail|nut|cam|gap)_\d+[ab]?)'
        bad=re.compile(rf'  (use {n0} =|joint (tilt\d+|ballpos_\d+|{n0}_on) =|let [kt]\d+ =|fit \w+ = threaded\({n0},)'); K=[x for x in L if not any(bad.match('  '+y.strip()) for y in x.split('\n'))]
        open(O2+'/main.asm.txt','w').write('\n'.join(K)+'\n'); print('sub',len(K)); sys.exit()
    open(O+'main.asm.txt','w').write('\n'.join(L)+'\n')
    open(O+'printer.txt','w').write('{"name": "FLSUN T1 Pro", "bed": ["184 mm", "184 mm", "330 mm"]}\n')
    json.dump({"v":1,"createdOnFiles":{"v":1,"at":"2026-12-25T23:00:00Z" if H else "2026-12-26T00:30:00Z"},"title":name,"units":"metric","couldInjure":True,"risks":["injury"],"suggest":[{"title":"Try it","about":"See the slats move, sped up"},{"title":"Show motion","about":"Follow the drive, part by part"},{"title":"Build it","about":"Print, order, saw and hang it"},{"title":"Check runtime","about":"Estimate hours for your friction"}]},open(O+'design.json','w'),indent=1)
    print(len(L),'lines, bodies',sum('use ' in l for l in L),'turns %.1f fall/turn %.3f'%(TURNS,FALL), 'weight x',w)
