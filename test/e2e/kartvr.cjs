// Usage: node test/e2e/kartvr.cjs <url> <path to iwer.min.js>
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const [url,iwer]=process.argv.slice(2), errors=[];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try {
  const p=await browser.newPage({viewport:{width:720,height:420}});
  p.on('pageerror',err=>{console.error(err.message);errors.push(err.message)});
  await p.addInitScript({path:iwer});
  await p.addInitScript(()=>{
    window.dev=new IWER.XRDevice(IWER.metaQuest3);
    dev.installRuntime({forceInstall:true});dev.stereoEnabled=false;dev.position.set(0,1.5,0);
    dev.controllers.left.position.set(-.2,1.2,-.3);
    dev.controllers.right.position.set(.2,1.2,-.3);
  });
  await p.goto(url+'?debug');
  await p.waitForFunction(()=>document.body.dataset.ready,null,{timeout:180000});
  await p.evaluate(()=>{rm.renderer.render=()=>rm.scene.updateMatrixWorld()});
  await p.click('#vr',{force:true});
  await p.waitForFunction(()=>rm.input.vr,null,{timeout:30000});
  await p.evaluate(()=>{
    window.L=dev.controllers.left;window.R=dev.controllers.right;
    window.a=rm.arena;window.c=a.karts;a.to('karts');
  });
  await p.waitForFunction(()=>rm.me.head.p.y>310 && rm.me.head.p.y<310.6);
  await p.evaluate(()=>{
    const b=c.board, it=b.items.find(i=>i.id==='race0');
    const tip=z=>b.mesh.localToWorld(new rm.T.Vector3(((it.x+it.w/2)/b.w-.5)*b.sx,(.5-(it.y+it.h/2)/b.h)*b.sy,z));
    b.poke([tip(.07)],.2);b.poke([tip(.004)],.1);
  });
  await p.waitForFunction(()=>c.driver?.mode==='grid');
  console.log('VR selector and seat passed');
  await p.evaluate(()=>R.updateButtonValue('a-button',1));
  await p.waitForFunction(()=>c.current?.phase==='count');
  await p.evaluate(()=>{R.updateButtonValue('a-button',0);R.updateButtonValue('trigger',1)});
  await p.waitForFunction(()=>c.driver.k.v>10);
  await p.evaluate(()=>{L.updateAxes('thumbstick',-.77,0);L.updateButtonValue('squeeze',1)});
  await p.waitForFunction(()=>c.driver.k.charge>.48);
  await p.evaluate(()=>{L.updateAxes('thumbstick',0,0); L.updateButtonValue('squeeze',0)});
  await p.waitForFunction(()=>c.driver.k.boost>0);
  console.log('Quest throttle, steering, drift and boost passed');
  await p.evaluate(()=>{R.updateButtonValue('trigger',0); R.updateAxes('thumbstick',0,-1)});
  await p.waitForFunction(()=>c.driver.k.v===0);
  await p.evaluate(()=>{R.updateAxes('thumbstick',0,0);L.updateButtonValue('y-button',1)});
  await p.waitForFunction(()=>!c.track && a.area==='karts');
  console.log('Reset and exit passed'); assert.deepEqual(errors,[]);
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
