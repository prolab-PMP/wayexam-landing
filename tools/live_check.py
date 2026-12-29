import asyncio,os,hashlib,json
from playwright.async_api import async_playwright
G='/home/claude/game/'
files=[os.path.relpath(os.path.join(d,f),G) for d,_,fs in os.walk(G) for f in fs if '__pycache__' not in d and not f.endswith('.md') and not f.endswith('.txt') and '/db' not in d and not d.endswith('db')]
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],proxy={'server':os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else None)
        c=await b.new_context(viewport={'width':390,'height':700},has_touch=True,is_mobile=True); pg=await c.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('https://gwarakdo-production.up.railway.app/',timeout=60000)
        bad=[]
        for f in files:
            q='?v=3' if f.startswith('a/p/') and f.endswith('.glb') else ''
            h=await pg.evaluate("async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)return 'HTTP'+r.status;const b=await r.arrayBuffer();const d=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}",'/'+f+q)
            if h!=hashlib.sha256(open(G+f,'rb').read()).hexdigest(): bad.append(f+' '+h[:12])
        print('files',len(files),'bad',bad[:12])
        if not bad:
            await pg.reload(); await pg.wait_for_function('window.__g',timeout=240000)
            r=await pg.evaluate("(async()=>{const g=__g;g.ST.auto=false;g.ST.r.setAnimationLoop(null);document.querySelector('#load')?.remove();window.__skip=1;g.save.study=true;g.start(3);for(let i=0;i<200;i++){g.advance(.05);if(i%50==0)await new Promise(r=>setTimeout(r,0))}return {q:g.T.places.filter(p=>p.qid).length,talk:g.T.places.filter(p=>p.talk).length,st:g.W.stages.filter(s=>s.on).length,pal:g.pal.o.visible}})()")
            print('live',r,'errs',errs[:3])
        await b.close()
asyncio.run(m())
