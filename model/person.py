from body import *
S,HR,HR2,TOP,TOP2,BOT,SOCK,SHOE,SOLE,BAG,BAG2,METAL,HAT,HAT2,BLUSH,DARK=range(16)
def make(sp,out,lod=.62):
    rs=np.random.RandomState(sp.get('seed',3)); pr=dict(spine=.86,neck=.8,sh=.84,arm=.90,hand=.86,hipw=.86,leg=.95); pr.update(sp.get('prop',{})); nodes,idx,W=skeleton(pr)
    P={k[6:] if k.startswith('Bip01 ') else k:W[k][:3,3] for k in idx}; M=Mesh(); T=lambda n:max(60,int(n*lod)); res=.0065 if lod>.5 else .008
    bones=[n['name'] for n in nodes][1:]; bi={b[6:]:i for i,b in enumerate(bones) if b!='Bip01'}
    e=lambda a,b,k:P[a]+(P[b]-P[a])*k
    SG={'Pelvis':(P['Pelvis']+[0,-.03,0],P['Spine']),'Spine':(P['Spine'],P['Spine1']),'Spine1':(P['Spine1'],P['Spine2']),'Spine2':(P['Spine2'],P['Neck']),'Neck':(P['Neck'],P['Head']),'Head':(P['Head']+[0,.03,0],P['Head']+[0,.2,0])}
    for s in 'LR':
        t=lambda n:s+' '+n
        SG.update({t('Clavicle'):(P[t('Clavicle')],P[t('UpperArm')]),t('UpperArm'):(P[t('UpperArm')],P[t('Forearm')]),t('Forearm'):(P[t('Forearm')],P[t('Hand')]),t('Hand'):(P[t('Hand')],P[t('Finger2')]),t('Thigh'):(P[t('Thigh')],P[t('Calf')]),t('Calf'):(P[t('Calf')],P[t('Foot')]),t('Foot'):(P[t('Foot')],P[t('Toe0')]),t('Toe0'):(P[t('Toe0')],P[t('Toe0')]+[0,0,.08])})
        for q in '01234': a,b=P[t('Finger'+q)],P[t('Finger'+q+'1')]; SG[t('Finger'+q)]=(a,b); SG[t('Finger'+q+'1')]=(b,b+(b-a)*.9)
    def skin(v,use,pw=5,soft=.012):
        D=np.stack([seg(v,*SG[b]) for b in use],1); w=(1/(D+soft))**pw
        for k,b in enumerate(use):
            if b[1]==' ': w[:,k]*=np.clip(.5+(v[:,0] if b[0]=='L' else -v[:,0])/.05,0,1)
        o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); 
        if ww.shape[1]<4: ww=np.pad(ww,((0,0),(0,4-ww.shape[1]))); o=np.pad(o,((0,0),(0,4-o.shape[1])))
        ww/=ww.sum(1,keepdims=True); ww[ww<.02]=0; ww/=ww.sum(1,keepdims=True); return np.array([bi[b] for b in use])[o],ww
    def part(fn,lo,hi,tris,pal,use,r=None,sway=0,ao=None,**k):
        v,n,f=surf(fn,lo,hi,r or res,T(tris*k.pop('q',1))); p=pal
        if isinstance(pal,tuple): v,n,f,p=layers(v,n,f,*pal)
        J,w=skin(v,use,**k); sp.setdefault('_st',[]).append(len(f)); M.add(v,n,f,p,sway(v) if callable(sway) else sway,J,w,ao(v) if ao else None); return v
    def rigid(v,n,f,pal,bone,sway=0): J=np.zeros((len(v),4),int); J[:,0]=bi[bone]; w=np.zeros((len(v),4)); w[:,0]=1; M.add(v,n,f,pal,sway,J,w)
    TOR=['Pelvis','Spine','Spine1','Spine2','Neck','L Clavicle','R Clavicle','L UpperArm','R UpperArm']; hy=P['Pelvis'][1]; fat=sp.get('fat',1.)
    fold=lambda p,a,f1=70,f2=34: a*(np.sin(p[:,1]*f1+np.sin(p[:,0]*f2+1)*2.2+p[:,2]*19)*.6+np.sin(p[:,1]*f1*.55+p[:,0]*41-p[:,2]*27+2)*.4)
    # ---- 머리 ----
    hc=P['Head']+np.array([0,.098,.016]); hs=sp.get('head',1.); H=lambda x,y,z:hc+np.array([x,y,z])*hs
    ch=sp.get('chin',0.)
    def headF(p):
        d=ell(p,H(0,.018,-.012),np.array([.103,.108,.112])*hs); d=su(d,ell(p,H(0,-.036,.020),np.array([.079,.058,.082])*hs),.045); d=su(d,ell(p,H(0,-.089-ch,.057),np.array([.017,.016,.022])*hs),.056)
        d=su(d,cone(p,H(0,-.022,.099),H(0,-.041,.112),.004,.0062),.016)
        for s in (-1,1): d=su(d,ell(p,H(s*.097,-.020,-.006),np.array([.012,.031,.021])*hs),.008); d=ss(d,ell(p,H(s*.109,-.018,.002),np.array([.007,.020,.012])*hs),.006)
        d=su(d,cone(p,P['Neck']+[0,-.03,-.004],P['Head']+[0,.03,.0],.040,.034),.02); return d
    hv=part(headF,H(-.13,-.24,-.14),H(.13,.14,.14),2600,S,['Spine2','Neck','Head'],r=.0045,soft=.02)
    # 얼굴 그림을 붙일 앞면
    v,n,f=M.V[-1],M.N[-1],M.F[-1]-(M.n-len(M.V[-1])); q=(v-hc)/hs; ok=(n[:,2]>.12)&(q[:,2]>.018)&(np.abs(q[:,0])<.094)&(q[:,1]>-.10)&(q[:,1]<.075); ff=f[ok[f].all(1)]; us=np.unique(ff); mp=-np.ones(len(v),int); mp[us]=np.arange(len(us)); M.fV=v[us]+n[us]*.0011; M.fN=n[us]; M.fU=np.stack([q[us][:,0]/.2+.5,.5-(q[us][:,1]+.012)/.2],1); M.fF=mp[ff]
    # ---- 팔과 손 ----
    sl=sp.get('sleeve',.62)            # 1 = 손목까지
    for s in 'LR':
        t=lambda n:P[s+' '+n]; sg=1 if s=='L' else -1; A=t('Forearm'); B=t('Hand')
        def arm(p):
            d=cone(p,t('UpperArm'),A,.036,.030); d=su(d,cone(p,A,B,.030,.0205),.012); hd=(t('Finger2')-B); mid=(t('Finger1')+t('Finger4'))/2; d=su(d,cone(p,B,B+(mid-B)*.55,.021,.024),.012); d=su(d,cone(p,t('Finger1')*.8+B*.2,t('Finger4')*.8+B*.2,.0125,.0115),.018)
            for q,r in zip('1234',(.0098,.0100,.0095,.0085)): a,b=t('Finger'+q),t('Finger'+q+'1'); d=su(d,su(cone(p,a,b,r,r*.94),cone(p,b,b+(b-a)*.95,r*.94,r*.72),.002),.004)
            a,b=t('Finger0'),t('Finger01'); return su(d,su(cone(p,B*.5+a*.5,b,.0125,.0105),cone(p,b,b+(b-a)*1.05,.0105,.0078),.003),.009)
        pts=np.array([A,B,t('Finger21'),t('Finger01'),t('UpperArm') if sl<.5 else A]); lo=pts.min(0)-.06; hi=pts.max(0)+.06
        part(arm,lo,hi,1500 if lod>.5 else 1100,S,[s+' '+b for b in ['UpperArm','Forearm','Hand','Finger0','Finger01','Finger1','Finger11','Finger2','Finger21','Finger3','Finger31','Finger4','Finger41']],r=.0045,soft=.004)
    # ---- 윗옷 ----
    hem=sp.get('hem',-.045); lo_=np.array([0,hy+hem,0]); loose=sp.get('loose',1.); kind=sp.get('top','hood')
    def topF(p):
        w=.110*fat*loose; d=cone(p,[0,hy+hem-.02,-.002],P['Spine1']+[0,0,.004],w*sp.get('flare',1.09 if hem>-.06 else 1.26),.099*fat*loose,(1.20,1,.95)); d=su(d,cone(p,P['Spine1']+[0,0,.004],P['Spine2']+[0,.05,.006],.100*fat*loose,.094*loose,(1.24,1,.92)),.04)
        for s in 'LR':
            t=lambda n:P[s+' '+n]; en=t('UpperArm')+(t('Forearm')-t('UpperArm'))*min(1,sl/.5); d=su(d,cone(p,P['Spine2']+[0,.085,-.006],t('UpperArm')+[0,.002,0],.056,.050),.03); rr=.050*loose; d=su(d,cone(p,t('UpperArm'),en,rr,.046*loose),.022)
            if sl>.5: e2=t('Forearm')+(t('Hand')-t('Forearm'))*(sl-.5)*2; d=su(d,cone(p,t('Forearm'),e2,.045*loose,.040*loose),.018)
        d=su(d,cone(p,P['Neck']+[0,-.05,-.005],P['Neck']+[0,.004,-.003],.066,.054),.02)
        d=d+fold(p,.0042)*np.clip((P['Spine2'][1]+.06-p[:,1])/.1,.25,1); cut=(hy+hem)-p[:,1]+.004*np.sin(np.arctan2(p[:,2],p[:,0])*6); d=np.maximum(d,cut) if sl else d
        nk=cone(p,P['Neck']+[0,-.02,.0],P['Neck']+[0,.08,.006],.050,.056); return ss(d,nk,.006)
    Y=lambda a,b:[lambda v:a-v[:,1],lambda v:v[:,1]-b]; TL=[]
    if sp.get('rib',1): TL.append(([lambda v:v[:,1]-(hy+hem+.030)],TOP2))
    if sp.get('rib',1) and sl>.5:
        for s in 'LR': a,b=P[s+' Forearm'],P[s+' Hand']; ab=(b-a)/((b-a)@(b-a)); sg=1 if s=='L' else -1; TL.append(([lambda v,a=a,ab=ab:(sl-.5)*2-.13-(v-a)@ab,lambda v,sg=sg:.14-v[:,0]*sg],TOP2))
    if sp.get('stripe'):
        for k in range(1,6): y=hy+hem+.044*k; TL.append((Y(y-.008,y+.008)+[lambda v:np.abs(v[:,0])-.125],TOP2))
    if sp.get('zip'): TL.append(([lambda v:-v[:,0]-.006,lambda v:v[:,0]-.006,lambda v:.02-v[:,2]],TOP2))
    if sp.get('vest'):
        xx=P['L UpperArm'][0]*.94; B=[lambda v:-v[:,0]-xx,lambda v:v[:,0]-xx]; TL.append((B,TOP2))
        for y in (.075,.175): TL.append((Y(hy+y-.016,hy+y+.016)+B,METAL))
        for s in (-1,1): TL.append(([lambda v,s=s:.052-v[:,0]*s,lambda v,s=s:v[:,0]*s-.080,lambda v:hy+.19-v[:,1]],METAL))
    topP=(TOP,TL)
    part(topF,[-.62,hy+hem-.03,-.2],[.62,P['Neck'][1]+.06,.2],2600,topP,TOR+['L Forearm','R Forearm','L Thigh','R Thigh'] if hem<-.08 else TOR+['L Forearm','R Forearm'],soft=.02)
    if kind=='hood':
        hz=P['Neck']+np.array([0,-.008,-.052])
        def hood(p):
            q=p-(P['Neck']+[0,-.012,-.022]); a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0]/1.02,q[:,2]/1.0); bk=.5-.5*np.cos(a); y=q[:,1]-(.016-.034*bk*0-.018*(1-bk)); R=.070+.012*bk; th=.0145+.021*bk; d=np.sqrt((r-R)**2+((y+.018*bk)/1.35)**2)-th; d=su(d,ell(p,P['Neck']+[0,-.055,-.098],[.066,.062,.030]),.03); return d+fold(p,.002)
        part(hood,P['Neck']+[-.14,-.15,-.17],P['Neck']+[.14,.08,.12],1100,TOP,['Spine2','Neck','L Clavicle','R Clavicle'],soft=.05)
        for s in (-1,1): a=P['Neck']+np.array([s*.026,-.035,.072]); part(lambda p:su(cone(p,a,a+[s*.004,-.085,.022],.0032,.0032),cone(p,a+[s*.004,-.085,.022],a+[s*.004,-.100,.022],.005,.005),.002),a-.12,a+[.1,.03,.1],110,SOLE,['Spine2'],r=.003)
    if kind in('shirt','coat'):
        for s in (-1,1):
            c0=P['Neck']+np.array([0,.004,.0]); R=rot('z',-s*.55)@rot('x',-.5); part(lambda p:np.maximum(rbox(p,P['Neck']+[s*.034,-.006,.062],[.026,.036,.006],.005,R),-10),P['Neck']+[-.1,-.09,-.02],P['Neck']+[.1,.07,.13],160,TOP2,['Spine2','Neck'],r=.004)
        part(lambda p:np.maximum(np.abs(cone(p,P['Neck']+[0,-.03,-.006],P['Neck']+[0,.034,.0],.062,.057)-.004)-.005,np.maximum(p[:,1]-P['Neck'][1]-.026+.35*np.clip(p[:,2],0,1),P['Neck'][1]-.03-p[:,1])),P['Neck']+[-.1,-.05,-.1],P['Neck']+[.1,.06,.1],420,TOP2,['Spine2','Neck'],r=.004,soft=.04)
    # ---- 아래옷 ----
    ln=sp.get('pants',.46); wd=sp.get('wide',1.)     # 1 = 발목까지
    LEG=['Pelvis','Spine']+[f'{s} {b}' for s in 'LR' for b in ('Thigh','Calf')]
    def pk(s,k): a,b,c=P[s+' Thigh'],P[s+' Calf'],P[s+' Foot']; return a+(b-a)*k*2 if k<.5 else b+(c-b)*(k-.5)*2
    if sp.get('skirt'):
        L=sp['skirt']; 
        def sk(p):
            y=np.clip((hy+.10-p[:,1])/L,0,1); r=np.hypot(p[:,0]/1.12,p[:,2]/.92); a=np.arctan2(p[:,2],p[:,0]); R=.088*fat+(.125*wd)*y**.9+.0095*y*np.sin(a*13)+.004*np.sin(a*5+1)*y; d=(r-R)*.72; return np.maximum(np.maximum(d,p[:,1]-hy-.10),hy+.10-L-p[:,1])
        part(sk,[-.30,hy+.06-L,-.27],[.30,hy+.13,.27],2000,BOT,LEG,soft=.07,sway=lambda v:np.clip((hy-v[:,1])/L,0,1)*.5)
    else:
        def pants(p):
            d=ell(p,[0,hy+.022,-.004],[.112*fat,.085,.088*fat])
            for s in 'LR':
                a=P[s+' Thigh']+[0,-.02,0]; n=pk(s,min(ln,.5)); r0=(.070 if hem>-.06 else .062)*fat; r1=.060*wd; d=su(d,cone(p,a,n,r0,(r1 if ln<.5 else .056*wd)),.026); d=su(d,ell(p,[0,hy-.062,0],[.050,.055*(1+.5*(wd>1.3)),.070]),.03)
                if ln>.5: d=su(d,cone(p,pk(s,.5),pk(s,ln),.056*wd,.052*wd),.018)
            d=np.maximum(d,p[:,1]-hy-.085); return d+fold(p,.0036,60,30)*np.clip((hy+.02-p[:,1])/.08,0,1)
        y1=pk('L',ln)[1]
        def ptP(v): c=np.full(len(v),BOT); 
        part(pants,[-.26,y1-.07,-.17],[.26,hy+.12,.17],2300,BOT,LEG,soft=.012)
    for s in 'LR':
        t=lambda n:P[s+' '+n]; sg=1 if s=='L' else -1; sock=sp.get('sock',.80)
        if ln<.85 or sp.get('skirt'):
            def leg(p): d=cone(p,t('Thigh'),t('Calf'),.058,.043); d=su(d,cone(p,t('Calf'),t('Foot')+[0,.02,0],.041,.027),.02); return su(d,ell(p,t('Calf')+(t('Foot')-t('Calf'))*.30+[0,0,-.014],[.036,.080,.036]),.022)
            st=pk(s,max(.05,(ln if not sp.get('skirt') else .1)-.1)); part(leg,[min(t('Foot')[0],t('Thigh')[0])-.09,t('Foot')[1]-.02,-.12],[max(t('Foot')[0],t('Thigh')[0])+.09,st[1],.12],560,(S,[([lambda v:v[:,1]-pk(s,sock)[1]],SOCK)]),[s+' Thigh',s+' Calf',s+' Foot'],r=.007,soft=.01)
        fo=t('Foot'); to=t('Toe0'); ax=(to-fo)*[1,0,1]; ax/=np.linalg.norm(ax); R=np.stack([np.cross([0,1,0],ax),[0,1,0],ax],1); c=fo*[1,0,1]+ax*.056; gy=.0
        def shoe(p):
            q=(p-c)@R; z=q[:,2]; w=.040+.008*np.clip(z/.09,-1,1); d=ell(p,c+[0,.040,0]+ax*.055,[.046,.037,.066],R); d=su(d,ell(p,c+[0,.046,0]-ax*.052,[.041,.052,.050],R),.03); d=su(d,ell(p,c+[0,.055,0]-ax*.005,[.038,.042,.060],R),.03)
            if sp.get('boot',1): d=su(d,cone(p,fo+[0,-.01,-.004],fo+[0,.030*sp.get('boot',1),-.004],.040,.041),.02)
            sl2=np.stack([np.abs(q[:,0])-(.044+.004*np.clip(z/.1,-1,1)),np.abs(p[:,1]-.016)-.016],1); e2=np.hypot(q[:,0]/.047,np.clip(np.abs(z)-.062,0,1)/.052)-1; so=np.maximum(e2*.045,sl2[:,1]); return np.maximum(su(d,so,.006),-p[:,1])
        part(shoe,c-[.13,.01,.13],c+[.13,.19,.13],900,(SHOE,([([lambda v:.088-(v-c)@R[:,2]+.4*(v[:,1]-.03)],SOLE)] if sp.get('toe',1) else [])+[([lambda v:v[:,1]-.031],SOLE),([lambda v:.066-v[:,1],lambda v:-((v-c)@R[:,0])-.017,lambda v:(v-c)@R[:,0]-.017,lambda v:.0-(v-c)@R[:,2]],SOLE)]),[s+' Calf',s+' Foot',s+' Toe0'],r=.0055,soft=.02)
    # ---- 배낭 ----
    if sp.get('bag'):
        b0=P['Spine2']+np.array([0,-.075,-.175]); k=sp['bag']; BB=['Spine1','Spine2']
        part(lambda p:su(rbox(p,b0,[.118*k,.155*k,.066],.045),ell(p,b0+[0,.10*k,-.012],[.108*k,.075*k,.070]),.03)+fold(p,.0025,46,25),b0-.24,b0+.26,900,(BAG,[([lambda v:b0[1]+.040*k-v[:,1],lambda v:v[:,1]-b0[1]-.053*k],BAG2)]),['Spine2'],r=.008)
        part(lambda p:rbox(p,b0+[0,-.055*k,-.072],[.086*k,.068*k,.030],.024)+fold(p,.002),b0-.24,b0+[.24,.24,.1],420,(BAG,[([lambda v:b0[1]-.024*k-v[:,1],lambda v:v[:,1]-b0[1]+.014*k],BAG2)]),['Spine2'],r=.007)
        for s in (-1,1): part(lambda p:rbox(p,b0+[s*.122*k,-.06*k,.0],[.022,.060*k,.036],.02),b0-.24,b0+.24,180,BAG2,['Spine2'],r=.007)
        part(lambda p:np.sqrt((np.hypot(p[:,0]-b0[0],p[:,1]-b0[1]-.172*k)-.022)**2+(p[:,2]-b0[2]-.02)**2)-.0055,b0+[-.06,.10*k,-.05],b0+[.06,.24*k,.08],160,BAG2,['Spine2'],r=.004)
        if sp.get('roll',1): part(lambda p:np.maximum(np.hypot(p[:,1]-b0[1]+.185*k,p[:,2]-b0[2]+.012)-.043,np.abs(p[:,0])-.135*k)-.004,b0-[.24,.30,.12],b0+[.24,-.08,.12],420,(BLUSH,[([lambda v,q=q:q*.075*k-.011-v[:,0],lambda v,q=q:v[:,0]-q*.075*k-.011],BAG2) for q in (-1,1)]),['Spine1','Spine2'],r=.007)
        for s,sg in (('L',1),('R',-1)):        # 어깨끈
            ua=P[s+' UpperArm']; x=ua[0]*.60; pts=[b0+[x*.75-b0[0],.12*k,.055],P['Spine2']+[x,.150,-.075],P['Spine2']+[x,.168,-.01],P['Spine2']+[x*1.02,.120,.074],P['Spine2']+[x*1.04,.02,.112],P['Spine2']+[x*1.12,-.09,.092],P['Spine1']+[x*1.42,-.03,.03],b0+[x*.95,-.12*k,.05]]; pts=[np.asarray(p,float) for p in pts]
            # 몸 표면 바깥으로 민다
            from scipy.interpolate import CubicSpline
            cs=CubicSpline(np.arange(len(pts)),np.array(pts)); u=np.linspace(0,len(pts)-1,34); c=cs(u)
            for _ in range(10):
                d=topF(c); g=np.stack([topF(c+np.eye(3)[i]*.004)-topF(c-np.eye(3)[i]*.004) for i in range(3)],1); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; need=.008-d; c=c+g*need[:,None]*(np.arange(len(c))>2)[:,None]*(np.arange(len(c))<len(c)-3)[:,None]*.7
            tg=np.gradient(c,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); d=topF(c); g=np.stack([topF(c+np.eye(3)[i]*.004)-topF(c-np.eye(3)[i]*.004) for i in range(3)],1); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; bn=np.cross(tg,g); bn/=np.linalg.norm(bn,axis=1,keepdims=True)
            V=[];Nn=[];F=[]; prof=[(-1,0),(-.8,1),(.8,1),(1,0),(.8,-1),(-.8,-1)]
            for i in range(len(c)):
                for a,b in prof: V.append(c[i]+bn[i]*a*.019+g[i]*(b*.006)); nn=bn[i]*a*.8+g[i]*b; Nn.append(nn/np.linalg.norm(nn))
                if i: 
                    for q in range(6): a,b=(i-1)*6+q,(i-1)*6+(q+1)%6; F+= [[a,b,a+6],[b,b+6,a+6]]
            V=np.array(V);Nn=np.array(Nn);F=np.array(F); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
            if (np.einsum('ij,ij->i',fn,Nn[F[:,0]])>0).mean()<.5: F=F[:,::-1]
            J,w=skin(V,['Spine1','Spine2',s+' Clavicle'],soft=.05); M.add(V,Nn,F,BAG2,0,J,w)
    import hair; hair.build(sp,M,rigid,part,H,hs,P,rs,lod,headF)
    write(out,M,nodes,idx,bones,W); print(sp['_st'],'hair',sum(len(f) for f in M.F)-sum(sp['_st'])); print(out,'tri',sum(len(f) for f in M.F),'face',len(M.fF),'h',round(max(v[:,1].max() for v in M.V),3))
def write(out,M,nodes,idx,bones,W):
    V=np.concatenate(M.V).astype('<f4'); N=np.concatenate(M.N).astype('<f4'); U=np.concatenate(M.U); C=np.concatenate(M.C); J=np.concatenate(M.J).astype('u1'); Wt=np.concatenate(M.W); F=np.concatenate(M.F)
    fj=np.zeros((len(M.fV),4),'u1'); fj[:,0]=bones.index('Bip01 Head'); fw=np.zeros((len(M.fV),4)); fw[:,0]=1
    bin_=b''; bv=[]; ac=[]
    def acc(a,ct,ty,norm=False,tg=34962):
        nonlocal bin_; a=np.ascontiguousarray(a); b=a.tobytes(); bv.append({'buffer':0,'byteOffset':len(bin_),'byteLength':len(b),**({'target':tg} if tg else {})}); d={'bufferView':len(bv)-1,'componentType':ct,'count':len(a),'type':ty}
        if norm: d['normalized']=True
        if ty=='VEC3' and ct==5126: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        ac.append(d); bin_+=b+b'\0'*(-len(b)%4); return len(ac)-1
    n8=lambda n:np.concatenate([np.round(n*127).astype('i1'),np.zeros((len(n),1),'i1')],1)
    def n3(n): 
        a=n8(n); nonlocal bin_; b=a.tobytes(); bv.append({'buffer':0,'byteOffset':len(bin_),'byteLength':len(b),'byteStride':4,'target':34962}); ac.append({'bufferView':len(bv)-1,'componentType':5120,'normalized':True,'count':len(a),'type':'VEC3'}); bin_+=b; return len(ac)-1
    w8=lambda w:(lambda q:(q.__setitem__((slice(None),0),q[:,0]+255-q.sum(1)),q)[1])(np.round(w*255).astype(int)).astype('u1')
    uv=np.stack([np.round(U[:,0]*8),np.round(U[:,1]*255)],1).astype('u1')
    p0={'attributes':{'POSITION':acc(V,5126,'VEC3'),'NORMAL':n3(N),'TEXCOORD_0':None,'JOINTS_0':acc(J,5121,'VEC4'),'WEIGHTS_0':acc(w8(Wt),5121,'VEC4',True)},'indices':acc(F.reshape(-1).astype('<u2' if len(V)<65536 else '<u4'),5123 if len(V)<65536 else 5125,'SCALAR',False,34963),'material':0}
    p0['attributes']['TEXCOORD_0']=acc(np.concatenate([uv,np.zeros((len(uv),2),'u1')],1)[:,:2].astype('<u2')*257,5123,'VEC2',True)
    pr=[p0]
    if len(M.fF): pr.append({'attributes':{'POSITION':acc(M.fV.astype('<f4'),5126,'VEC3'),'NORMAL':n3(M.fN),'TEXCOORD_0':acc(np.clip(np.round(M.fU*65535),0,65535).astype('<u2'),5123,'VEC2',True),'JOINTS_0':acc(fj,5121,'VEC4'),'WEIGHTS_0':acc(w8(fw),5121,'VEC4',True)},'indices':acc(M.fF.reshape(-1).astype('<u2'),5123,'SCALAR',False,34963),'material':1})
    ibm=np.stack([np.linalg.inv(W[b]).T for b in bones]).astype('<f4').reshape(-1,16); ib=acc(ibm,5126,'MAT4',False,None); nn=copy.deepcopy(nodes); 
    for x in nn:
        if not x['children']: del x['children']
        x['translation']=[round(float(t),5) for t in x['translation']]; x['rotation']=[round(float(t),6) for t in x['rotation']]
    nn.append({'name':'body','mesh':0,'skin':0}); g={'asset':{'version':'2.0','generator':'gwarakdo'},'scene':0,'scenes':[{'nodes':[0,len(nn)-1]}],'nodes':nn,'meshes':[{'primitives':pr}],'skins':[{'joints':[idx[b] for b in bones],'inverseBindMatrices':ib,'skeleton':1}],'materials':[{'name':'toon'},{'name':'face'}],'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':len(bin_)}]}
    js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); open(out,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(bin_))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bin_),b'BIN\0')+bin_)
