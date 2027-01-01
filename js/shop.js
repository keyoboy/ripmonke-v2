// Physical display buttons, a wardrobe for owned clothes and the fitting mirror.
import * as T from '../vendor/three.module.js';
import { Panel } from './panel.js';
import { ITEMS } from './wallet.js';
import { model } from './cosmetics.js';
import { COLORS } from './ape.js';
import { buildMall, fascia } from './mall.js';
import { Z, TO, W, START, FLOOR, COVER, HALF, MIRROR, bayX, SLOTS, BAYS, inHall, inVault } from './mallplan.js';
import { buildVault } from './vault.js';

export const DYES = ['PURPLE', 'RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'CYAN', 'PINK', 'BLACK', 'WHITE', 'BROWN'];
const V = (x=0, y=0, z=0) => new T.Vector3(x,y,z);
const sorted = (...slots) => ITEMS.map((it,i) => i).filter(i => slots.includes(ITEMS[i].slot)).sort((a,b) => ITEMS[a].price - ITEMS[b].price);
export const PAGES = [['HATS', sorted('head')], ['FACE & BODY', sorted('eyes','face','neck','back','shoulder')], ['TO HOLD', sorted('left','right')]];

/** Keep saved IDs as-is and spread the stock evenly within each collection.
 * Additional items fill spare slots and then the shuttered storefronts. */
export function displays(pages=PAGES) {
  // Nothing from the vault is for sale, and what is new gets a storefront of its own.
  const bays = [], extra = [];
  pages=pages.map(([title,list])=>[title,list.filter(i=>{
    if(ITEMS[i]?.fresh) extra.push(i);
    return !ITEMS[i]?.feat && !ITEMS[i]?.fresh;
  })]);
  extra.sort((a,b)=>ITEMS[a].price-ITEMS[b].price);
  const fill = (side, first, count, title, list) => {
    const rest = list.slice(0, count*SLOTS);
    extra.push(...list.slice(count*SLOTS));
    for (let k=0; k<count; k++) {
      const items=rest.splice(0,Math.ceil(rest.length/(count-k)));
      bays.push({side, k:first+k, title, items});
    }
  };
  fill(-1,0,3,...pages[0]);
  fill(1,0,1,...pages[1]);
  fill(1,1,2,...pages[2]);
  for (const side of [-1,1]) for (let k=3;k<BAYS;k++) {
    const items=extra.splice(0,SLOTS);
    bays.push({side,k,title:items.length?'NEW ARRIVALS':'COMING SOON',items});
  }
  for (const b of bays) while (extra.length && b.items.length<SLOTS) b.items.push(extra.shift());
  if (extra.length) throw new Error('Add a new mall bay for these cosmetics');
  return bays;
}

// Use the same crosshair and fingertip hit testing as the rest of the world.
// Each button is a separate, raised object directly below its own item.
class BuyButton extends Panel {
  constructor(i,wallet,buy) {
    super(512,112,.676);
    this.i=i; this.wallet=wallet; this.buy=buy;
    const rim = new T.Mesh(new T.BoxGeometry(.703,.172,.073), new T.MeshLambertMaterial({color:0xb37c32}));
    rim.position.z=-.043; this.mesh.add(rim);
    this.mesh.name='Buy '+ITEMS[i].id; this.refresh();
  }
  refresh() {
    const i=this.i, item=ITEMS[i], own=this.wallet.has(i), x=this.x;
    this.old=false;
    this.spots=own?[]:[{id:item.id,x:0,y:0,w:this.w,h:this.h,fn:()=>this.buy(i)}];
    x.fillStyle=own?'#104940':this.hot?'#fff6d0':'#f4bc58'; x.fillRect(0,0,this.w,this.h);
    x.fillStyle=own?'#d3ffe2':'#2a1b0a';
    x.font='bold 54px sans-serif'; x.textAlign='center'; x.textBaseline='middle';
    x.fillText(own?'OWNED':'BUY   ·   '+item.price+' COINS',256,59,474);
    this.tex.needsUpdate=true;
  }
}

function wardrobe(hall,wallet,update) {
  const x=MIRROR-TO-.501, yaw=-Math.PI/2;
  const rack=new Panel(1024,768,1.52), dye=new Panel(1024,594,1.52);
  let page=0;
  for (const [p,z,title,sub] of [[rack,-2.56,'WARDROBE','YOUR COLLECTION'],[dye,2.56,'FUR COLOUR','FREE TO CHANGE']]) {
    p.mesh.position.set(x,.788,z); p.mesh.rotation.y=yaw; hall.add(p.mesh);
    fascia(hall,V(x,1.67,z),yaw,1.51,.421,title,sub,'#362220');
  }
  rack.draw=()=>{
    const owned=PAGES[page][1].filter(i=>wallet.has(i)), active=owned.filter(i=>wallet.on(i)).length;
    rack.text(active+' ON',50,61,37,'#f7dfb4');
    rack.text(wallet.purse+' COINS',974,61,39,'#ffcf68','right',575);
    PAGES.forEach(([label],k)=>rack.button('page'+k,label,44+k*315,109,305,93,()=>{page=k;},
      {size:36,fill:k===page?'#186459':'#281b1b',stroke:k===page?'#eac477':'#765536'}));
    if(!owned.length) {
      rack.text('NOTHING OWNED HERE YET',512,391,47,'#ffdfa2','center',916);
      rack.text('Buy items under the displays',512,486,37,'#fff2df','center',902);
    }
    owned.forEach((i,k)=>{
      const on=wallet.on(i), x=44+(k%2)*474, y=232+Math.floor(k/2)*100;
      rack.button(ITEMS[i].id,'',x,y,461,91,()=>{if(wallet.wear(i))update(i);},
        {fill:on?'#125747':'#342522',stroke:on?'#ffcd73':'#916f4e'});
      rack.text(ITEMS[i].name,x+22,y+30,29,'#fff7e1','left',418);
      rack.text(on?'ON   /   TAKE OFF':'PUT ON',x+22,y+65,23,on?'#ffcf68':'#d3c7ba');
    });
  };
  dye.draw=()=>{
    dye.text(DYES[wallet.color] || DYES[0],512,74,53,'#fff1cb','center');
    COLORS.forEach((c,i)=>{
      const x=52+(i%6)*155+(i>=6?78:0), y=150+Math.floor(i/6)*192;
      dye.button('c'+i,'',x,y,139,158,()=>{wallet.dye(i);update();},
        {fill:c||'#8b2be2',stroke:wallet.color===i?'#fff':'#150d0c'});
      if(wallet.color===i) {
        dye.x.strokeStyle='#fff1be'; dye.x.lineWidth=9; dye.x.strokeRect(x-2,y-2,143,162);
        dye.x.fillStyle='#171617'; dye.x.fillRect(x+43,y+52,53,53);
        dye.text('✓',x+70,y+77,34,'#fff','center');
      }
    });
  };
  rack.refresh(); dye.refresh();
  return {rack,dye};
}

const MW=3.1, MH=2.2, MY=FLOOR+1.245;
// A window onto the reflected room. Its four edges define the projection,
// so moving sideways changes the view instead of rotating a fixed mannequin.
export function mirrorCamera(cam,eye) {
  const d=MIRROR-eye.x, y=MY-eye.y, z=eye.z-Z;
  if(d<.035) return false;
  cam.position.set(MIRROR+d,eye.y,eye.z);
  cam.rotation.set(0,Math.PI/2,0); cam.near=d; cam.far=d+28;
  cam.projectionMatrix.makePerspective(z-MW/2,z+MW/2,y+MH/2,y-MH/2,d,cam.far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld(); return true;
}
function fittingMirror(hall) {
  const cam=new T.PerspectiveCamera(), geo=new T.PlaneGeometry(MW,MH), uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
  const glass=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x28484a,fog:false,toneMapped:false}));
  glass.name='Fitting room mirror';
  glass.position.set(MIRROR-TO,MY-FLOOR,0); glass.rotation.y=-Math.PI/2; hall.add(glass);
  const previous=V();
  let target, wait=0;
  function reflect(dt,head,renderer,scene,dress) {
    const eye=head.p, d=MIRROR-eye.x;
    if (!hall.visible || d>18 || Math.abs(eye.z-Z)>5.3 || eye.y>FLOOR+3.8) return;
    const forward=V(0,0,-1).applyQuaternion(head.q);
    if(forward.dot(V(MIRROR,MY,Z).sub(eye)) < -1.5) return;
    wait-=dt;
    if ((wait>0 && previous.distanceToSquared(eye)<.09) || !mirrorCamera(cam,eye)) return;
    previous.copy(eye);
    wait=1/(d>10?3:d>5?12:30);
    if(!target) {
      target=new T.WebGLRenderTarget(768,544);
      glass.material.map=target.texture; glass.material.color.set(0xffffff); glass.material.needsUpdate=true;
    }
    const was=renderer.getRenderTarget(), xr=renderer.xr.enabled, undo=dress('mirror');
    try {
      glass.visible=false; renderer.xr.enabled=false; renderer.setRenderTarget(target);
      renderer.render(scene,cam);
    } finally {
      renderer.setRenderTarget(was); renderer.xr.enabled=xr; glass.visible=true; undo();
    }
  }
  return {glass,reflect};
}

export function buildShop(lobby,phys,asset,wallet,changed,sound,notify) {
  const plan=displays(), {entrance,hall,gem}=buildMall(lobby,phys,plan);
  const {glass,reflect}=fittingMirror(hall), buttons=[], shown=[], balances=[];
  let last='', t=0;
  const update=i=>{sound.play('click',null,.65); changed(i);};
  const {rack,dye}=wardrobe(hall,wallet,update), vault=buildVault(hall,asset,wallet,update);
  const refresh=()=>{
    last=wallet.purse+' '+wallet.look+' '+wallet.extra+' '+wallet.own;
    vault.refresh();
    for (const paint of balances) paint(wallet.purse+' COINS');
    for (const p of buttons) p?.refresh();
    rack.refresh(); dye.refresh();
  };
  function buy(i) {
    if(wallet.has(i))return;
    if(!wallet.buy(i)) {
      sound.play('deny'); notify('NEED '+(ITEMS[i].price-wallet.coins)+' MORE COINS',2); return;
    }
    sound.play('coin'); refresh(); notify(ITEMS[i].name+' EQUIPPED',2); changed(i);
  }
  for(const {side,k,title,items} of plan) {
    const x=bayX(k)-TO, yaw=side<0?0:Math.PI;
    fascia(hall,V(x,2.54,side*6.501),yaw,3.77,.458,title,'',items.length?'#0c3736':'#412541');
    if(!items.length)continue;
    balances.push(fascia(hall,V(x,1.86,side*7.418),yaw,1.41,.283,wallet.purse+' COINS'));
    items.forEach((i,n)=>{
      const offset=(n-(items.length-1)/2)*Math.min(1.21,3.88/items.length);
      const u=x-side*offset, g=new T.Group(), m=model(i,asset);
      const b=new T.Box3().setFromObject(m), mid=b.getCenter(V()), size=b.getSize(V());
      const f=Math.min(2.2,.57/size.y,.58/Math.hypot(size.x,size.z));
      m.scale.multiplyScalar(f); m.position.copy(mid).multiplyScalar(-f); g.add(m);
      g.name=ITEMS[i].name; g.position.set(u,1.11,side*(W-.82)); g.rotation.y=yaw;
      hall.add(g); const spin=[]; m.traverse(o=>{if(o.userData.spin)spin.push(o);});
      shown.push({g,yaw,spin,cape:m.userData.cape||m.userData.mini});
      const plinth=new T.Mesh(new T.CylinderGeometry(.293,.308,.063,24),new T.MeshLambertMaterial({color:0xd8b070}));
      plinth.position.set(u,.72,g.position.z); hall.add(plinth);
      fascia(hall,V(u,.556,side*6.482),yaw,.704,.132,ITEMS[i].name);
      const p=new BuyButton(i,wallet,buy);
      p.mesh.position.set(u,.363,side*6.423); p.mesh.rotation.y=yaw; hall.add(p.mesh); buttons[i]=p;
    });
  }
  const panels=[rack,dye,...buttons.filter(Boolean),...vault.panels], active=[], local=V();
  refresh(); hall.visible=false;
  return {entrance,hall,glass,reflect,buttons,wardrobe:rack,dye,refresh,active,
    at:V(MIRROR-1.68,FLOOR,Z), front:V(START-1.18,.77,Z),
    tick(dt,p) {
      const inside=(inHall(p.x,p.z) || inVault(p.x,p.z)) && p.y<-.8;
      hall.visible=inside || (p.x>=START-3.65 && p.x<=TO+.3 && Math.abs(p.z-Z)<HALF+.32 && (p.y<-.3 || (p.x<COVER && p.y<2.6)));
      active.length=0; vault.g.visible=inside && p.x>MIRROR-2;
      if(vault.g.visible)vault.tick(dt);
      if(!hall.visible)return;
      if(last!==wallet.purse+' '+wallet.look+' '+wallet.extra+' '+wallet.own)refresh();
      t+=dt; gem.rotation.y+=dt*.64; gem.position.y=1.63+Math.sin(t*1.65)*.05;
      for(const {g,yaw,cape,spin} of shown) {
        for(const o of spin)o.rotation.y+=dt*5;
        g.rotation.y=yaw+.55*Math.sin(t*.92+g.position.x);
        g.position.y=1.11+.026*Math.sin(t*2+g.position.x);
        cape?.tick(dt);
      }
      local.copy(p).sub(hall.position);
      for(const panel of panels) {
        if(local.distanceTo(panel.mesh.position)<3.2)active.push(panel);
        else { panel.wait=0; panel.armed.fill(true); if(panel.hot){panel.hot=null;panel.later();} }
      }
    }
  };
}
