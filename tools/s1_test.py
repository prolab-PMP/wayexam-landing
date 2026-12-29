# 현장 1호 시험: 화면 찍기 + 걸어보기(그리지 않고 계산만)
import asyncio,os,sys,json
from playwright.async_api import async_playwright
ROOT='/home/claude/s1'; T3='/home/claude/tmp/package'
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':int(os.environ.get('W',1280)),'height':int(os.environ.get('H',800))}); logs=[]
        pg.on('pageerror',lambda e:logs.append('ERR '+str(e)[:400])); pg.on('console',lambda c:logs.append('LOG '+c.text[:300]) if c.type in ('error','warning') else None)
        async def h(r):
            u=r.request.url
            if 'three@0.180.0' in u: f=T3+u.split('three@0.180.0')[1]
            elif u.startswith('http://g.local/'): f=ROOT+'/'+(u[15:].split('?')[0] or 'index.html')
            else: return await r.abort()
            if not os.path.isfile(f): return await r.fulfill(status=404)
            t={'.js':'text/javascript','.html':'text/html','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'}.get(os.path.splitext(f)[1],'application/octet-stream')
            await r.fulfill(body=open(f,'rb').read(),content_type=t)
        await pg.route('**/*',h); await pg.goto('http://g.local/index.html?man=1&q='+os.environ.get('Q','high'))
        try: await pg.wait_for_function('window.__done',timeout=120000)
        except Exception as e: print('TIMEOUT',logs); await b.close(); return
        for i,job in enumerate(json.load(open(sys.argv[1]))):
            out=await pg.evaluate('''(j)=>{const G=window.G,P=G.P,C=G.C; if(j.at){P.x=j.at[0];P.y=j.at[1];P.z=j.at[2];P.vy=0;} if(j.yaw!==undefined)C.yaw=j.yaw; if(j.dp!==undefined)C.dp=j.dp; if(j.face!==undefined)P.face=j.face;
              G.setFloor(!!j.floor); G.setBlue(!!j.blue); G.setTop(!!j.top); const tr=[];
              for(const w of (j.walk||[])){ let n=0; while(Math.hypot(w[0]-P.x,w[1]-P.z)>.18&&n<900){ const dx=w[0]-P.x,dz=w[1]-P.z,d=Math.hypot(dx,dz),sn=Math.sin(C.yaw),cs=Math.cos(C.yaw); G.mv.x=(dx*cs-dz*sn)/d; G.mv.y=(dx*sn+dz*cs)/d; const yw=C.yaw; G.step(1/30); C.yaw=yw; n++; } tr.push([+P.x.toFixed(2),+P.y.toFixed(2),+P.z.toFixed(2),n]); }
              G.mv.x=G.mv.y=0; if(j.go!==undefined){ G.go(G.ENDS[j.go]); let n=0; while(G.busy()&&n<900){G.step(1/30);n++;} tr.push(['go',+P.x.toFixed(2),+P.y.toFixed(2),+P.z.toFixed(2),n]); } if(j.spin){ let mn=99; for(let k=0;k<120;k++){ C.yaw+=Math.PI*2/120; G.step(1/30); mn=Math.min(mn,C.pos.distanceTo(C.tg)); } tr.push(['minDist',+mn.toFixed(2),'want',+C.d.toFixed(2)]); } for(let k=0;k<(j.settle||70);k++)G.step(1/30); if(j.pose){P.sp=2.6;P.ph=j.pose;G.step(.001);} G.hud(); G.draw(); const f=G.info(); return {tr,tris:f.triangles,calls:f.calls,e:+C.e.toFixed(2)}}''',job)
            print(i,json.dumps(out))
            if job.get('shot'): await pg.screenshot(path=job['shot'])
        print('logs',logs[:6]); await b.close()
asyncio.run(m())
