import asyncio,sys,io,json; sys.path.insert(0,'/home/claude/tmp'); from shot import main
from PIL import Image
W_,H_=int(sys.argv[1]),int(sys.argv[2]); JOBS=json.loads(sys.argv[3])
JS="""(async()=>{const g=__g;window.__skip=1;g.save.study=true;g.save.auto=false;g.auto=false;g.start('home');await g.go(.4);const W=g.W;window.__W=W;
window.__walk=(pts,start)=>{const p=W.pos.clone();p.set(...start);const tr=[];for(const [gx,gz] of pts){let n=0;while(Math.hypot(gx-p.x,gz-p.z)>.2&&n<600){const dx=gx-p.x,dz=gz-p.z,d=Math.hypot(dx,dz);p.x+=dx/d*.1;p.z+=dz/d*.1;W.collide(p);const gr=W.ground(p.x,p.z,p.y);p.y=gr<p.y-.02?Math.max(gr,p.y-.25):gr;n++;}tr.push([+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),n]);}return JSON.stringify(tr)};
return JSON.stringify({cast:W.me.cast.length,i:W.me.i,floors:W.T.floors.length,solids:W.T.solids.length,ends:W.s1.ENDS.map(e=>[+e.x.toFixed(1),+e.y.toFixed(2),+e.z.toFixed(1),e.dx,e.t])});})()"""
async def s(pg,logs):
    print(await pg.evaluate(JS))
    for j in JOBS:
        if 'walk' in j: print('walk',await pg.evaluate(f"__walk({json.dumps(j['walk'])},{json.dumps(j['start'])})")); continue
        await pg.evaluate(f"(async()=>{{const g=__g,W=__W;W.top={json.dumps(bool(j.get('top')))};W.warp({j['at'][0]},{j['at'][1]});if({json.dumps('y' in j)})W.pos.y={j.get('y',0)};W.yaw={j.get('yaw',0)};W.face={j.get('face',3.14)};W.snap=true;await g.go({j.get('t',.5)});W.snap=true;await g.go(.12);}})()")
        Image.open(io.BytesIO(await pg.screenshot())).convert('RGB').save(j['shot'])
    for x in logs:
        if 'GL Driver' not in x and 'KHR_parallel' not in x and 'ERR_FAILED' not in x and '404' not in x: print('LOG',x[:300])
asyncio.run(main(s,W_,H_))
