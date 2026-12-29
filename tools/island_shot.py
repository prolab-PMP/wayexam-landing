import sys,asyncio,mimetypes,os,json
from playwright.async_api import async_playwright
ROOT='/home/claude/game'; T3='/home/claude/tmp/package'
async def main(script,W=390,H=844):
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':W,'height':H},device_scale_factor=float(os.environ.get("DSF","1")),has_touch=W<800,is_mobile=W<800)
        logs=[]; pg.on('console',lambda m:logs.append(m.type+': '+m.text[:600])); pg.on('pageerror',lambda e:logs.append('ERR '+str(e)[:900]))
        async def h(r):
            u=r.request.url
            if 'three@0.180.0' in u: f=T3+u.split('three@0.180.0')[1]
            elif u.startswith('http://g.local/'): f=ROOT+'/'+(u[15:].split('?')[0] or 'index.html')
            else: return await r.abort()
            if not os.path.isfile(f): return await r.fulfill(status=404)
            t={'.js':'text/javascript','.html':'text/html','.jpg':'image/jpeg'}.get(os.path.splitext(f)[1],'application/octet-stream')
            await r.fulfill(body=open(f,'rb').read(),content_type=t)
        await pg.route('**/*',h); await pg.goto('http://g.local/')
        try: await pg.wait_for_function('window.__g',timeout=240000)
        except Exception as e: logs.append('TIMEOUT')
        else:
            await pg.evaluate('''()=>{const g=__g; g.ST.auto=false; g.ST.r.setAnimationLoop(null); g.go=async(s,fps=20)=>{for(let i=0;i<s*fps;i++){g.advance(1/fps); await 0; await new Promise(r=>setTimeout(r,0));}; const f=g.ST.focus; Object.assign(g.ST.shift,f); g.ST.draw(.03,g.run?1:.5);}; document.querySelector('#load')?.remove()}''')
            await script(pg,logs)
        print('\n'.join(dict.fromkeys(logs))); await b.close()
