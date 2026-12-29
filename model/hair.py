from body import *
S,HR,HR2,TOP,TOP2,BOT,SOCK,SHOE,SOLE,BAG,BAG2,METAL,HAT,HAT2,BLUSH,DARK=range(16)
def tube(c,w,th,out,ns=6,flat=1.):       # 끝이 뾰족한 머리 다발
    c=np.asarray(c); t=np.gradient(c,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; o=out-t*np.einsum('ij,ij->i',out,t)[:,None]; o/=np.linalg.norm(o,axis=1,keepdims=True)+1e-9; b=np.cross(t,o); V=[];N=[];F=[]; n=len(c)
    for i in range(n):
        for q in range(ns):
            a=2*np.pi*q/ns+np.pi/ns; V.append(c[i]+b[i]*np.cos(a)*w[i]+o[i]*np.sin(a)*th[i]); m=b[i]*np.cos(a)/max(w[i],1e-3)+o[i]*np.sin(a)/max(th[i],1e-3); N.append(m/np.linalg.norm(m))
        if i:
            for q in range(ns): a,b2=(i-1)*ns+q,(i-1)*ns+(q+1)%ns; F+=[[a,a+ns,b2],[b2,a+ns,b2+ns]]
    V=np.array(V);N=np.array(N);F=np.array(F); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    if (np.einsum('ij,ij->i',fn,N[F[:,0]])>0).mean()<.5: F=F[:,::-1]
    return V,N,F
def build(sp,M,rigid,part,H,hs,P,rs,lod,headF):
    h=sp.get('hair'); hat=sp.get('hat'); c0=H(0,.018,-.012); R0=np.array([.103,.108,.112])*hs
    if h:
        kind=h['k']; nseg=9 if lod>.5 else 5; ns=6 if lod>.5 else 4
        # 머릿속: 이마 선 뒤만 덮는다
        def cap(p):
            q=(p-c0)/hs; d=ell(p,c0,R0+(.004 if hat else .009)); hl=.030-q[:,1]+np.clip(q[:,2],-.2,.2)*.95-.028; side=np.clip((q[:,2]+.012)*1.2+(-.02-q[:,1])*.6,-1,1); return np.maximum(np.maximum(d,hl*.6),(-.075-q[:,1])*.8)
        part(cap,H(-.13,-.11,-.14),H(.13,.15,.14),700,HR,['Head'],r=.0065)
        whorl=np.array([.012,.94,-.34]); whorl/=np.linalg.norm(whorl)
        def strand(az,end,lift,w,drop,flare,curl,start=.10,tw=0.,pal=HR,wv=0.):
            # 가마에서 az 방향으로 머리통을 따라 end(라디안)까지 가고, 그 뒤 drop 만큼 떨어진다
            up=whorl; a=np.array([0,0,1.])-up*up[2]; a/=np.linalg.norm(a); b=np.cross(up,a); d=a*np.cos(az)+b*np.sin(az); pts=[];outs=[]; L1=(end-start)*.11*hs; L=L1+drop; ph=rs.rand()*6
            for u in np.linspace(0,1,nseg):
                s=u*L; th=start+min(s,L1)/(.11*hs); r=up*np.cos(th)+d*np.sin(th); ly=lift*np.sin(np.pi*min(1,u*1.15+.08)); ly=ly*np.clip((.02-r[1])*8,0,1)-.006*(r[1]>0) if hat else ly; x=c0+r*(R0+.012*hs+ly); o=r.copy()
                if s>L1: k=s-L1; x=x+np.array([0,-1,0])*k+np.array([r[0],0,r[2]])*flare*k**1.4*6+np.array([np.cos(az*3),0,np.sin(az*3)])*curl*k; o=np.array([r[0],.15,r[2]])
                x=x+np.cross(o,[0,1,0])*np.sin(u*3.1*wv+ph)*.008*(wv>0)*u; x=x+np.array([np.sin(az+1.57),0,np.cos(az+1.57)])*tw*u*u; pts.append(x); outs.append(o)
            u=np.linspace(0,1,nseg); W=w*np.minimum(1,.55+1.6*u)*np.clip((1-u)*2.3,0,1)**.62; W[-1]=.0012; c=np.array(pts); V,N,F=tube(c,W,np.maximum(W*.42,.0012),np.array(outs),ns); rigid(V,N,F,pal,'Head',np.repeat(np.clip((np.linspace(0,1,nseg)*L-L1)/.2+.05,0,1),ns))
        D=lambda x:np.deg2rad(x); J=lambda a:(rs.rand()-.5)*2*a; q=1 if lod>.5 else .66
        def ring(n,f,off=0):
            n=max(5,int(n*q))
            for i in range(n):
                az=(i+off)/n*2*np.pi; a=(np.degrees(az)+180)%360-180; f(az+J(.10),a)
        def bang(a,end,w,lift=.010,drop=.0,tw=0.): strand(D(a),D(end),lift,w,drop,.0,0,start=.16,tw=tw)
        wk=1/q**.6
        if kind=='messy':          # 바람에 뻗친 머리
            ring(12,lambda z,a:strand(z,D(116 if abs(a)>100 else 102 if abs(a)>62 else 84)+J(.05),.006,.034*wk,.055 if abs(a)>95 else .03 if abs(a)>62 else .0,.12,J(.15),start=.3))
            ring(11,lambda z,a:strand(z,D(96 if abs(a)>90 else 80 if abs(a)>50 else 62)+J(.12),.020,.034*wk,.040*(abs(a)>55),.42,J(.25),start=.12),.5)
            ring(8,lambda z,a:strand(z,D(66 if abs(a)>60 else 46)+J(.16),.034,.031*wk,.034,.62,J(.4),start=.02),.25)
            for a,e,w,t in [(-50,96,.024,-.012),(-30,101,.024,.016),(-8,97,.026,-.022),(14,102,.024,.018),(33,97,.023,-.012),(50,95,.023,.012)]: bang(a,e,w,.020,.0,t)
            for s in (-1,1): bang(s*68,114,.020,.006,.028)
        elif kind in('bob','long','pony','bun','wave'):
            L={'bob':.055,'long':.24,'pony':.0,'bun':.0,'wave':.17}[kind]; bk=kind in('pony','bun')
            if not bk:
                ring(17,lambda z,a:strand(z,D(108 if abs(a)>62 else 88),.006,.030*wk,(L if abs(a)>58 else 0)*(1+J(.05)),(-.10 if kind=='bob' else .02),0,start=.2,wv=kind=='wave'))
                ring(14,lambda z,a:strand(z,D(104 if abs(a)>62 else 80),.014,.029*wk,(L*.86 if abs(a)>58 else 0)*(1+J(.10)),(-.02 if kind=='bob' else .06),0,start=.1,wv=kind=='wave'),.5)
                ring(8,lambda z,a:strand(z,D(76)+J(.1),.019,.026*wk,.0,.2,0,start=.05),.3)
            else:
                kn=H(0,.030 if kind=='pony' else .074,-.128 if kind=='pony' else -.098)
                n=int(20*q)
                for i in range(n):
                    a=i/n*2*np.pi; st=c0+np.array([np.sin(a)*R0[0]*1.02,.034*hs if abs(np.sin(a))<.8 and np.cos(a)>0 else -.055*hs*(np.cos(a)<0)-.01*hs,np.cos(a)*R0[2]*.98]); st[1]+=.045*hs*max(0,np.cos(a)); pts=[]; 
                    for u in np.linspace(0,1,nseg): x=st*(1-u)+kn*u; r=(x-c0)/(R0+.0135*hs); x=c0+r/max(np.linalg.norm(r),1e-6)*(R0+.0135*hs+.005*np.sin(np.pi*u)-(.010 if hat and r[1]>.12 else 0)); pts.append(x)
                    c=np.array(pts); w=.022*wk*np.array([.35 if k==0 else 1 for k in range(nseg)])*np.linspace(1,.55,nseg); V,N,F=tube(c,w,w*.4+.001,c-c0,ns); rigid(V,N,F,HR,'Head')
                if kind=='pony':
                    part(lambda p:np.sqrt((np.linalg.norm((p-kn)*[1,1,0],axis=1)-.020)**2+(p[:,2]-kn[2])**2)-.0095,kn-.05,kn+.05,150,HAT2,['Head'],r=.005)
                    for i in range(int(11*q)):
                        a=rs.rand()*6.28; r=.026*np.sqrt(rs.rand()); pts=[]; LL=.27*(1+J(.12)); 
                        for u in np.linspace(0,1,nseg+2): pts.append(kn+np.array([np.cos(a)*r*(1+u*1.3)*np.sin(np.pi*min(1,u+.25)),-LL*u**1.5+.028*np.sin(np.pi*min(1,u*2.2)),-.062*np.sin(min(1,u*1.7)*1.57)-.02*u+np.sin(a)*r*.7*np.sin(np.pi*min(1,u+.2))]))
                        u=np.linspace(0,1,nseg+2); w=.027*wk*np.minimum(1,.45+u*2)*np.clip((1-u)*2.2,0,1)**.6; w[-1]=.0012; V,N,F=tube(np.array(pts),w,np.maximum(w*.55,.0012),np.array(pts)-(kn+[0,-.1,.04]),ns); rigid(V,N,F,HR,'Head',np.repeat(u**1.2,ns))
                else:
                    def bn(p): q2=p-kn-[0,.012,-.012]; a=np.arctan2(q2[:,1],q2[:,0]); return ell(p,kn+[0,.012,-.012],[.050,.046,.044])+.0035*np.sin(a*5+np.linalg.norm(q2,axis=1)*130)
                    part(bn,kn-.08,kn+.08,420,HR,['Head'],r=.005)
            bangs=h.get('bang','full')
            if bangs=='full':
                for a,e,w,t in [(-52,97,.021,0),(-35,100,.021,-.004),(-17,98,.021,.003),(0,100,.021,-.003),(17,98,.021,.004),(35,100,.021,0),(52,97,.021,0)]: bang(a,e,w,.012,.0,t)
            elif bangs=='side':
                for a,e,w,t in [(-50,96,.022,-.010),(-34,92,.022,-.022),(-16,86,.022,-.030),(4,82,.022,-.034),(24,88,.022,.026),(42,97,.022,.012)]: bang(a,e,w,.015,.0,t)
            for s in (-1,1): strand(D(s*66),D(112),.008,.017,.060 if bk or kind=='bob' else .11,.0,0,start=.3); strand(D(s*57),D(108),.010,.012,.040,.0,0,start=.3)
        elif kind=='short':        # 단정한 짧은 머리
            ring(18,lambda z,a:strand(z,D(116 if abs(a)>95 else 98 if abs(a)>62 else 72),.003,.027*wk,.012*(abs(a)>95),.0,0,start=.12)); ring(12,lambda z,a:strand(z,D(78 if abs(a)>62 else 60),.010,.027*wk,.0,.2,0,start=.06),.5)
            for a,e,w,t in [(-46,92,.022,-.012),(-26,93,.023,-.020),(-5,90,.023,-.020),(15,86,.023,-.014),(36,90,.023,.012)]: bang(a,e,w,.016,.0,t)
        elif kind=='curly':
            pts=[]; n=int(74*q)
            for i in range(n):
                y=1-2*(i+.5)/n; a=i*2.39996; r=np.sqrt(1-y*y); v=np.array([np.cos(a)*r,y,np.sin(a)*r])
                if v[1]<-.45 or (v[2]>.45 and v[1]<.36) or (v[1]<-.05 and v[2]>.15): continue
                pts.append(c0+v*(R0+.016)); 
            sph=np.array(pts); rr=.029+.008*rs.rand(len(sph)); rr*=wk
            part(lambda p:(np.linalg.norm(p[:,None]-sph[None],axis=2)-rr).min(1),H(-.17,-.10,-.17),H(.17,.19,.17),1900,HR,['Head'],r=.008,sway=.1)
    if hat=='cap':
        by=lambda p:c0[1]+.030*hs+.10*(p[:,2]-c0[2])*.35
        def capf(p): q=(p-c0)/hs; return np.maximum(su(ell(p,c0+[0,.004,-.004],R0+[.021,.030,.022]),ell(p,c0+[0,.030,-.030],R0*[.92,.86,.90]+[.018,.026,.018]),.03),by(p)-p[:,1])
        part(capf,H(-.16,-.02,-.17),H(.16,.18,.16),900,(HAT,[([lambda v:-v[:,0]-.052,lambda v:v[:,0]-.052,lambda v:c0[2]+.04-v[:,2]],HAT2)] if sp.get('panel') else []),['Head'],r=.007)
        def brim(p): z=(p[:,2]-c0[2])/hs; y=c0[1]+hs*(.060-.42*np.clip(z-.08,0,1)-2.4*p[:,0]**2); return np.maximum(np.abs(p[:,1]-y)-.0042,(np.hypot(p[:,0]/.100,(z-.098)/.112)-1)*.09)
        part(brim,H(-.14,-.06,.03),H(.14,.09,.25),420,HAT2 if not sp.get('panel') else HAT,['Head'],r=.005)
        part(lambda p:ell(p,H(0,.146,-.018),[.011,.007,.011]),H(-.03,.11,-.05),H(.03,.18,.02),60,HAT2,['Head'],r=.004)
    if hat=='straw':
        part(lambda p:np.maximum(ell(p,c0+[0,.012,-.004],R0+[.022,.036,.020]),c0[1]+.034*hs-p[:,1])+.0012*np.sin(p[:,1]*420),H(-.16,.0,-.17),H(.16,.2,.16),700,(HAT,[([lambda v:v[:,1]-c0[1]-.068*hs],HAT2)]),['Head'],r=.007)
        def brim(p): r=np.hypot(p[:,0],p[:,2]-c0[2]); a=np.arctan2(p[:,0],p[:,2]-c0[2]); y=c0[1]+.036*hs-.10*np.clip(r-.12,0,1)+.006*np.sin(a*3); return np.maximum(np.maximum(np.abs(p[:,1]-y)-.0042,r-.205-.004*np.sin(a*5)),.09-r)+.0010*np.sin(r*380)
        part(brim,H(-.24,-.03,-.25),H(.24,.09,.23),900,HAT,['Head'],r=.007)
    if hat=='helmet':
        part(lambda p:su(np.maximum(ell(p,c0+[0,.012,-.002],R0+[.031,.040,.033]),c0[1]+.026*hs-p[:,1]),np.maximum(np.hypot(p[:,0]/.040,1e-9)*.04-.018,np.abs(ell(p,c0+[0,.012,-.002],R0+[.034,.045,.036]))-.006)+np.where(p[:,1]>c0[1]+.06,0,.05),.010),H(-.17,.0,-.18),H(.17,.2,.18),1000,HAT,['Head'],r=.007)
        part(lambda p:np.maximum(np.maximum(np.abs(p[:,1]-c0[1]-.030*hs+.18*np.clip(p[:,2]-c0[2]-.1,0,1))-.006,np.hypot(p[:,0]/.150,(p[:,2]-c0[2]-.012)/.180)*.14-.14),.08-np.hypot(p[:,0],p[:,2]-c0[2])),H(-.18,-.02,-.20),H(.18,.09,.22),500,HAT,['Head'],r=.007)
        for s in (-1,1): part(lambda p:np.maximum(np.abs(np.abs(p[:,0])-.106*hs+.25*np.clip(c0[1]-.05*hs-p[:,1],0,1))-.0022,np.abs(p[:,2]-c0[2]-.022-.3*(c0[1]-p[:,1]))-.006)+np.where((p[:,0]*s>0)&(p[:,1]>c0[1]-.115*hs),0,.05),H(-.14,-.14,-.03),H(.14,.05,.12),140,DARK,['Head'],r=.0045)
    if sp.get('phones'):           # 목에 건 헤드폰
        n0=P['Neck']+np.array([0,.002,-.012])
        part(lambda p:np.sqrt((np.hypot((p-n0)[:,0],(p-n0)[:,2])-.084)**2+((p-n0)[:,1]+.25*(p-n0)[:,2])**2)-.008+np.where((p-n0)[:,2]<.045,0,.05),n0-.14,n0+.14,420,SOLE,['Spine2','Neck'],r=.006)
        for s in (-1,1): part(lambda p:rbox(p,n0+[s*.074,-.014,.062],[.017,.034,.030],.015,rot('y',s*.7)),n0-.16,n0+.16,260,HAT2,['Spine2','Neck'],r=.006)
    if sp.get('glass'):
        for s in (-1,1): part(lambda p:np.maximum(np.abs(np.hypot((p[:,0]-c0[0]-s*.043*hs)/1.1,p[:,1]-c0[1]+.034*hs)-.026)-.0022,np.abs(p[:,2]-H(0,0,.108)[2]+.35*np.abs(p[:,0])-.012)-.0026),H(-.1,-.08,.03),H(.1,.03,.16),260,DARK,['Head'],r=.0035)
        part(lambda p:cone(p,H(-.016,-.012,.114),H(.016,-.012,.114),.0022,.0022),H(-.03,-.04,.09),H(.03,.02,.13),40,DARK,['Head'],r=.003)
        for s in (-1,1): part(lambda p:cone(p,H(s*.076,-.014,.092),H(s*.108,-.006,-.004),.0022,.0022),H(-.13,-.04,-.03),H(.13,.03,.12),60,DARK,['Head'],r=.0035)
