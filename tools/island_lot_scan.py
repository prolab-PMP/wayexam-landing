import asyncio,sys,json; sys.path.insert(0,'/home/claude/tmp'); from shot import main
JS="""(async()=>{const g=__g;window.__skip=1;g.save.study=true;g.save.auto=false;g.auto=false;g.start('home');await g.go(.3);const T=g.W.T;const {height,zoneOf}=await import('./js/town.js');
const HW=16.5,HD=12.5,out=[];const S=T.solids,PL=T.places||[];
for(let cx=-116;cx<=116;cx+=4)for(let cz=-116;cz<=110;cz+=4){let mn=1e9,mx=-1e9;for(let x=cx-HW;x<=cx+HW;x+=3)for(let z=cz-HD;z<=cz+HD+6;z+=3){const h=g.W.ground(x,z,50);mn=Math.min(mn,h);mx=Math.max(mx,h);} if(mx-mn>2.2||mn<.1)continue;
 let ns=0;for(const s of S){ if(s[0]==='round'){ if(Math.abs(s[1]-cx)<HW+s[3]&&Math.abs(s[2]-cz)<HD+s[3])ns++; } else if(s[0]<cx+HW&&s[1]>cx-HW&&s[2]<cz+HD&&s[3]>cz-HD)ns++; }
 let np=0;for(const p of PL){ if(Math.abs(p.x-cx)<HW+2&&Math.abs(p.z-cz)<HD+2)np++; }
 const zn=[zoneOf(cx,cz,2),zoneOf(cx-HW,cz-HD,0),zoneOf(cx+HW,cz+HD,0),zoneOf(cx+HW,cz-HD,0),zoneOf(cx-HW,cz+HD,0)];
 out.push([cx,cz,+(mx-mn).toFixed(2),+mn.toFixed(2),ns,np,zn.join('/')]);}
out.sort((a,b)=>(a[4]+a[5]*3)-(b[4]+b[5]*3)||a[2]-b[2]);return JSON.stringify({n:out.length,top:out.slice(0,26),hero:[g.W.me.root.position.x,g.W.me.root.position.z],keys:Object.keys(T).join(',')});})()"""
async def s(pg,logs):
    print(await pg.evaluate(JS))
asyncio.run(main(s,640,400))
