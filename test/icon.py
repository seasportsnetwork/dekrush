import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':1024,'height':1024}); await pg.add_init_script("window.requestAnimationFrame=()=>0")
    await pg.goto('file:///home/claude/dekrush/dist/index.html')
    await pg.evaluate("""()=>{dek.start(9);const V=dek.view,G=dek.G;G.count=7;G.x=0;G.tx=0;G.gates=[{id:99,z:-6,left:{op:'mul',v:2},right:null}];for(let i=0;i<20;i++)V.draw(G,.02);
      const m=V.gateMeshes.get(99);m.sides.left.root.position.x=0;V.move.visible=true;V.cam.fov=34;V.cam.aspect=1;V.cam.updateProjectionMatrix();V.cam.position.set(1.6,4.6,8);V.cam.lookAt(0,1.25,-2);V.r.render(V.scene,V.cam);document.querySelectorAll('.screen,#hud').forEach(e=>e.remove())}""")
    await pg.screenshot(path='/home/claude/dekrush/ios/icon.png'); await b.close()
asyncio.run(main())
