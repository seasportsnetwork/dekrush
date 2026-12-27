import asyncio,sys
from playwright.async_api import async_playwright
BOT="""(function(){const G=dek.G; if(!G||G.state!='run')return; if(G.zones.length){G.tx=G.zones.length>1?0:(G.zones[0].x0+G.zones[0].x1)/2>0?-3:3;return}
const g=G.gates.filter(g=>!g.used&&g.z>-46).sort((a,b)=>b.z-a.z)[0],e=G.enemies.filter(e=>e.z>-46).sort((a,b)=>b.z-a.z)[0];const v=s=>!s?0:s.op=='mul'?99:s.op=='div'?-50:s.v;
if(g&&(!e||e.z<g.z||g.z>-8))G.tx=v(g.left)>v(g.right)?-2.5:2.5;else if(e)G.tx=e.x;else if(G.boss)G.tx=G.boss.x;const c=G.crates[0];if(c&&c.z>-40&&(!e||e.z<c.z))G.tx=c.x})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
    pg.on('console',lambda m:print('LOG',m.type,m.text[:300]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.__raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;")
    await pg.goto('file:///home/claude/dekrush/dist/index.html'); await pg.wait_for_timeout(800)
    async def shot(n): await pg.screenshot(path=f'/tmp/s_{n}.png')
    for a in sys.argv[1:]:
      if a=='home': await pg.evaluate("dek.menu();for(let i=0;i<8;i++)dek.tick(.05)"); await shot('home')
      elif a in('levels','upgrades'): await pg.evaluate(f"dek.save.level=13;dek.save.coins=640;for(let i=1;i<13;i++)dek.save.stars[i]=i%3+1;dek.{a}()"); await shot(a); await pg.evaluate("dek.menu()")
      else:
        L,ts=a.split(':'); await pg.evaluate(f"Object.assign(dek.save.up,{{recruits:{int(int(L)*.4)},power:{int(int(L)*.4)}}});dek.start({L});if({L}>27)dek.G.lose=()=>{{}};window.__t=0;void 0")
        for t in ts.split(','):
          st=await pg.evaluate("""([t,bot])=>{const V=dek.view,R=V.r.render;V.r.render=()=>{};while(__t<t){if((__t*20|0)%4==0)eval(bot);dek.tick(.05);__t+=.05}V.r.render=R;const a=performance.now();dek.tick(.016);const G=dek.G;return G?[G.state,G.count,G.weapon,G.enemies.length,G.boss?G.boss.z|0:null,V.r.info.render.calls,V.r.info.render.triangles,(performance.now()-a)|0]:null}""",[float(t),BOT]); print(L,t,st); await shot(f'{L}_{t}')
    await b.close()
asyncio.run(main())
