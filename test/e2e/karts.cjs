// Usage: node test/e2e/karts.cjs <url> [peer broker host:port]
// Without a broker, replace only the Peer transport with a local browser channel.
const {chromium}=require('playwright'), assert=require('node:assert/strict');

(async()=>{
const [url,broker]=process.argv.slice(2);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection','--autoplay-policy=no-user-gesture-required']})
let errors=[], pages=[];
try{
const ctx = await browser.newContext({viewport:{width:460,height:300}});
for (const n of ['Host','Friend']){
 const p=await ctx.newPage();pages.push(p)
 p.on('pageerror',e=>{errors.push(e.message);console.log(n,'ERROR',e.message,e.stack?.slice(0,200))})
 p.on('console',c=>{if(c.type()==='error')console.log(n,c.text().slice(0,150))})
 await p.goto(url+'?debug&broker='+(broker||'127.0.0.1:9200'),{timeout:120000});
 await p.waitForFunction(()=>document.body.dataset.ready,null,{timeout:140000})
 await p.evaluate(n=>{rm.renderer.render=()=>rm.scene.updateMatrixWorld(); rm.input.playing=true;document.querySelector('#title').hidden=true;rm.net.name=n;rm.net.device='test'+n;rm.net.options.config={iceServers:[]};rm.sim.still=true;},n)
if(!broker) await p.evaluate(()=>{
  const name = 'kart-test-session';
  class Hub {
    constructor(){this.listeners={}}
    on(k,f){(this.listeners[k] ||= []).push(f);return this}
    emit(k,value){for(const f of this.listeners[k]||[])f(value)}
  }
  class Data extends Hub {
    constructor(p,id){super();this.me=p;this.peer=id;this.open=true}
    send(m){this.me.bus.postMessage({t:'data',m,to:this.peer,from:this.me.id})}
    close(){this.open=false;this.emit('close')}
  }
  rm.net.Peer=class LocalPeer extends Hub {
    constructor(id){
      super();this.id=typeof id==='string'?id:'test-visitor';
      const b=this.bus=new BroadcastChannel(name);
      b.onmessage=({data:d})=>{
        if(d.to!==this.id)return;
        if(d.t==='hello'){
          this.c=new Data(this,d.from);this.emit('connection',this.c);
          b.postMessage({to:d.from,from:this.id,t:'ready'});this.c.emit('open')
        }else if(d.t==='ready')this.c.emit('open');
        else if(d.t==='data')this.c.emit('data',d.m);
      }
      setTimeout(()=>this.emit('open',this.id),10)
    }
    connect(to){this.c=new Data(this,to);this.bus.postMessage({to,from:this.id,t:'hello'});return this.c}
    destroy(){this.bus.close();this.destroyed=true}
    call(){return null}
  };
})
 console.log(n,'game ready')
}
const [h,f]=pages
await h.evaluate(()=>rm.net.host())
await h.waitForFunction(()=>rm.net.role==='host')
await f.evaluate(c=>rm.net.join(c),await h.evaluate(()=>rm.net.code))
await f.waitForFunction(()=>rm.net.role==='client',null,{timeout:20000})
await h.waitForFunction(()=>[...rm.players.values()].some(p=>p.ready))
console.log('Two connected game sessions over '+(broker?'WebRTC':'a test channel'))
const both=(fn,...args)=>Promise.all(pages.map(p=>p.evaluate(fn,...args)))
const until=fn=>Promise.all(pages.map(p=>p.waitForFunction(fn,null,{timeout:18000})))
await both(()=>{
 const a=window.a=rm.arena, c=window.club=a.karts;
 a.to('hub');const port=a.places.hub.portals.karts;
 a.g.turnTo(-Math.PI/2,port.at.clone().add(new rm.T.Vector3(0,.73,0)));a.cool=0;
 window.tap=id=>{const b=c.board; b.wait=0; if(!b.press(b.items.find(o=>o.id===id))) throw Error('missing '+id)};
})
await until(()=>a.area==='karts')
await h.evaluate(()=>tap('race0'))
await f.waitForFunction(()=>club.news.get('sunbay')?.drivers.length===1)
await f.evaluate(()=>tap('race0'))
await until(()=>a.area==='sunbay' && club.current?.drivers.length===2 && a.places.sunbay.models.size===2)
const slots=await both(()=>club.driver.slot)
assert.deepEqual(slots,[0,1])
console.log('Friends boarded separate karts on the same grid')
await f.keyboard.press('Enter')
await until(()=>club.current.phase==='count')
await both(()=>rm.input.keys.add('KeyW'))
assert.deepEqual(await both(()=>club.driver.k.v),[0,0])
await until(()=>club.current.phase==='run' && club.driver.k.v>9)
console.log('Shared countdown and moving karts passed')
await f.keyboard.down('Space')
await f.keyboard.down('KeyA')
await h.waitForFunction(()=>a.karts.league.meets.get('sunbay').drivers.get(1).k.skid)
await f.keyboard.up('KeyA')
await f.keyboard.up('Space')
await both(()=>rm.input.keys.clear())
console.log('Remote drift reached the room host')
await h.evaluate(()=>{
 const m=club.league.meets.get('sunbay')
 // Shorten this heat after exercising the input channel. Only the host
 // moves the karts to the last stretch. Finish times still come from physics.
 for(const [id,d] of m.drivers) Object.assign(d.k,{s:m.track.length*3-5-id*5,a:0,u:id?1:-1,v:17,steer:0})
 for(const d of m.drivers.values()) d.gate=3
})
await until(()=>club.current.phase==='results')
const results=await both(()=>club.current.drivers.map(d=>d.finish))
assert.deepEqual(...results)
assert.ok(results[0][0]>0 && results[0][1]>results[0][0])
console.log('Matching finish order and times',results[0])
await both(()=>club.action('KeyX'))
await until(()=>a.area==='karts' && !club.track)
await h.evaluate(()=>tap('free1'))
await f.evaluate(()=>tap('free2'))
await h.waitForFunction(()=>a.area==='copper' && club.news.get('neon')?.drivers.length===1)
await f.waitForFunction(()=>a.area==='neon')
assert.deepEqual(await both(()=>club.current.drivers.length),[1,1])
await f.evaluate(()=>club.action('KeyX'))
await h.waitForFunction(()=>club.news.get('neon').drivers.length===0)
console.log('Garage return, independent circuits and leaving passed')
assert.deepEqual(errors,[])
} catch(e){console.log(await Promise.all(pages.map(p=>p.evaluate(()=>window.rm&&[rm.net.role,rm.net.message,rm.arena.area,rm.arena.karts.current?.phase]))));throw e}
finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
