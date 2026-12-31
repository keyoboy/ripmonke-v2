// Usage: node test/e2e/mall.cjs <url> [screenshot prefix]
// Uses a fresh, local wallet in a separate browser context.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const [url, out] = process.argv.slice(2), errors = [];
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage({ viewport: { width: 1056, height: 656 } });
    p.on('pageerror', e => { console.log(e.message); errors.push(e.message); });
    p.on('console', m => { if (m.type() === 'error' && /WebGL|shader/i.test(m.text())) errors.push(m.text().slice(0,160)); });
    await p.goto(url + '?debug');
    await p.waitForFunction(() => document.body.dataset.ready || document.querySelector("#broken")?.hidden === false, null, { timeout: 180000 });
    assert.equal(await p.evaluate(() => document.body.dataset.ready),"1");
    await p.evaluate(() => rm.renderer.setAnimationLoop(null));
    await p.click('#desk', { force:true, timeout:90000 });
    await p.waitForFunction(() => document.pointerLockElement === rm.renderer.domElement, null, {timeout:10000});
    console.log('Started desktop controls');
    await p.evaluate(() => {
      const { renderer:r, me, input, shop, wallet, arena, scene } = rm;
      window.V = (...a) => new rm.T.Vector3(...a);
      const render = r.render.bind(r); r.setAnimationLoop(null);
      let t = performance.now(), draw = false;
      r.render = (...args) => draw ? render(...args) : scene.updateMatrixWorld();
      window.run = n => { for (let i=0;i<n;i++) rm.frame(t += 1000/72, null, !draw); };
      window.stand = (x,y,z,yaw=-Math.PI/2,pitch=0) => { arena.g.turnTo(yaw,V(x,y,z)); input.pitch=pitch; run(3); };
      window.shot = () => {
        draw=true; run(2); draw=false;
        return r.domElement.toDataURL().split(',')[1];
      };
      window.aimAt = (pan,id) => {
        const it=pan.items.find(o=>o.id===id);
        if (!it) throw Error('Missing '+id);
        const pt=pan.mesh.localToWorld(V(((it.x+it.w/2)/pan.w-.5)*pan.sx,(.5-(it.y+it.h/2)/pan.h)*pan.sy,0));
        const n=V(0,0,1).applyQuaternion(pan.mesh.getWorldQuaternion(new rm.T.Quaternion()));
        arena.g.turnTo(Math.atan2(n.x,n.z),pt.clone().addScaledVector(n,1.15).setY(shop.at.y+.52));
        run(20);
        const d=pt.sub(me.head.p);
        input.yaw=Math.atan2(-d.x,-d.z); input.pitch=Math.asin(d.y/d.length()); run(2);
        if (pan.hot!==id) throw Error('Crosshair missed '+id+' at '+me.head.p.toArray());
      };
      window.touch = pan => {
        const tip=d=>pan.mesh.localToWorld(V(0,0,d));
        pan.poke([tip(.075)],.1); return pan.poke([tip(.004)],.1);
      };
      wallet.earn(160); shop.refresh();
    });
    const shot = async name => {
      console.log('Rendering', name);
      const pixels = await p.evaluate(() => shot());
      if (out) fs.writeFileSync(out+name+'.png',Buffer.from(pixels,'base64'));
    };
    const click = async (panel,id) => {
      await p.evaluate(([panel,id])=>aimAt(typeof panel==='string'?rm.shop[panel]:rm.shop.buttons[panel],id),[panel,id]);
      await p.mouse.down(); await p.mouse.up();
    };
    await p.evaluate(()=>stand(.12,.85,-.12,-Math.PI/2,.14)); if (out) await shot('gate');
    assert.deepEqual(await p.evaluate(()=>{
      const pos=[];
      stand(2.25,.55,-.12);rm.input.keys.add('KeyW');run(400);pos.push(rm.me.head.p.y < -4.7);
      stand(14,-4.78,-.12,Math.PI/2);run(630);pos.push(rm.me.head.p.x < 3 && rm.me.head.p.y>.35);rm.input.keys.delete('KeyW');
      return pos;
    }),[true,true]);
    console.log('Walked down and back up');
    await p.evaluate(()=>stand(4.25,.05,-.12,-Math.PI/2,-.43)); if (out) await shot('stairs');
    await p.evaluate(()=>stand(14.3,-4.62,-.12,-Math.PI/2,.18)); if (out) await shot('hall');
    await click(3,'crown');
    assert.equal(await p.evaluate(()=>rm.wallet.coins),160);
    await click(0,'shades');
    assert.deepEqual(await p.evaluate(()=>[rm.wallet.coins,rm.wallet.on(0),rm.shop.buttons[0].items.length]),[110,true,0]);
    await p.mouse.down(); await p.mouse.up();
    assert.equal(await p.evaluate(()=>rm.wallet.coins),110);
    assert.deepEqual(await p.evaluate(()=>{
      const p=rm.shop.buttons[6]; aimAt(p,'party'); return [touch(p),rm.wallet.coins,rm.wallet.on(6)];
    }),[0,30,true]);
    console.log('Desktop mouse and fingertip purchases, balance and duplicate prevention passed');
    await click('wardrobe','page1'); await click('wardrobe','shades');
    assert.equal(await p.evaluate(()=>rm.wallet.on(0)),false);
    await click('wardrobe','shades'); await click('dye','c6');
    assert.deepEqual(await p.evaluate(()=>{
      const w=JSON.parse(localStorage.getItem('rm2-wallet'));
      return [w.coins,w.worn,w.color,rm.net.worn & 0xfffffff];
    }),[30,65,6,65+(6<<24)]);
    await p.evaluate(()=>{run(160);stand(30.02,-4.81,-.12,-Math.PI/2,.04);});
    await shot('mirror');
    assert.ok(await p.evaluate(()=>rm.shop.glass.material.map?.isRenderTargetTexture && !rm.views.get(2000).parts.get(1).g.visible));
    console.log('Wardrobe, colour, saved outfit, network appearance and mirror passed');
    if(out) {
      await p.evaluate(()=>stand(15.48,-4.68,4.14,Math.PI,.19)); await shot('display');
      await p.evaluate(()=>stand(27.35,-4.49,-.12,-Math.PI/2,.08));await shot('fitting');
    }
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
