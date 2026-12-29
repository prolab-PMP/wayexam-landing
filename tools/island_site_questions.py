import asyncio,sys,io,json; sys.path.insert(0,'/home/claude/tmp'); from shot import main
from PIL import Image
IDS=sys.argv[1].split(',')
JS="""(async()=>{const g=__g;window.__skip=1;g.save.study=true;g.save.auto=false;g.auto=false;g.start('home');await g.go(.4);window.__W=g.W;const T=g.W.T;
return JSON.stringify({n:T.places.filter(p=>p.s1).length,dest:document.querySelectorAll('#mapS button').length,ps:T.places.filter(p=>p.s1).map(p=>[p.qid,+p.x.toFixed(1),+p.y.toFixed(2),+p.z.toFixed(1),+p.sx.toFixed(1),+p.sz.toFixed(1)])});})()"""
async def s(pg,logs):
    print(await pg.evaluate(JS))
    for k,id in enumerate(IDS):
        r=await pg.evaluate("""(async(id)=>{const g=__g,W=__W,p=W.T.places.find(q=>q.qid===id);W.warp(0,60);await g.go(.3);W.warp(p.sx,p.sz);W.pos.y=p.y;W.face=Math.atan2(p.x-p.sx,p.z-p.sz);W.yaw=W.face+Math.PI;W.snap=true;await g.go(1.6);W.snap=true;await g.go(.1);return JSON.stringify({act:!!g.act,open:g.act&&g.act.open,q:g.act&&g.act.q&&g.act.q.id,y:+W.pos.y.toFixed(2)})})""",id)
        print(id,r); Image.open(io.BytesIO(await pg.screenshot())).convert('RGB').save(f'q{k}.png')
    for x in logs:
        if 'GL Driver' not in x and 'KHR_parallel' not in x and 'ERR_FAILED' not in x and '404' not in x: print('LOG',x[:300])
asyncio.run(main(s,390,760))
