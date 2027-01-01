import * as T from '../vendor/three.module.js';
import { AREA, portal } from './areas.js';
import { Panel } from './panel.js';
import { batch, label, light, vehicle, PAINT, V } from './kartart.js';
import { GRID, LAPS, TRACKS, COUNTDOWN } from './kartplan.js';
import { lap, classification } from './kartleague.js';
import { pads } from './pads.js';

const paper='#fffdf1', muted='#b4bdd3', dark='#101629', lime='#ddff58';
const text=(c,str,x,y,size,color=paper,align='left',max=1400,slant=false)=>{
  c.fillStyle=color; c.font=(slant?'italic ':'')+'900 '+size+'px sans-serif';
  c.textAlign=align; c.textBaseline='middle'; c.fillText(str,x,y,max);
};
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
function trace(c,t,x,y,w,h,drivers=[],id) {
  const m=t.line;
  if(!t.bounds) {
    const xs=m.map(p=>p.x), zs=m.map(p=>p.z);
    t.bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
  }
  const [left,top,right,bottom]=t.bounds, scale=Math.min(w/(right-left),h/(bottom-top));
  const X=u=>x+(u-(right+left)*.5)*scale, Y=v=>y+(v-(bottom+top)*.5)*scale;
  c.lineJoin='round'; c.beginPath();
  for(let i=0;i<m.length;i+=6) c.lineTo(X(m[i].x),Y(m[i].z));
  c.closePath();
  for (const [color,width] of [['#080d19',19],[t.color,10]]) { c.lineWidth=width;c.strokeStyle=color;c.stroke(); }
  rect(c,X(m[0].x)-4,Y(m[0].z)-11,8,22,paper);
  for (const d of drivers.filter(d=>d.mode!=='free' || d.id===id).sort((a,b)=>+(a.id===id)-+(b.id===id))) {
    const p=t.at(d.k.s,d.k.u);
    c.beginPath(); c.arc(X(p.x),Y(p.z),d.id===id?13:9,0,Math.PI*2);
    c.lineWidth=4; c.strokeStyle=dark; c.fillStyle=d.id===id?lime:paper; c.fill(); c.stroke();
  }
}
const gridCount=m=>m?.drivers.filter(d=>d.mode!=='free').length || 0;
export function garage(scene,phys,club) {
  const g=new T.Group(), floor=AREA.karts, art=batch(), neon=batch(), {box}=art;
  g.position.y=floor; scene.add(g); light(g);
  const wall=(x,y,z,w,h,d,color)=>{
    box(x,y,z,w,h,d,color); phys.addBox(V(x,y+floor,z),[w/2,h/2,d/2]);
  };
  wall(0,-.13,1,11,.26,9,0x364356); wall(0,2.1,-3.47,11,4.2,.16,0x121933);
  wall(0,2.1,5.47,11,4.2,.16,0x151e32); wall(0,4.19,1,11,.18,9,0x11172a);
  for(const d of [-1,1]) {
    wall(d*5.47,2.1,1,.16,4.2,9,0x111528);
    for(let j=0;j<9;j++) {
      box(d*5.34,1.5,j-3,.19,2.29,.94,j%2?0x293045:0x313a51);
      neon.box(d*5.2,1.6,j-3,.12,.047,.96,0x8eefff);
    }
    for(const y of [.12,3.2]) neon.box(d*5.26,y,1,.24,.092,8.94,0xcfff48);
    for(let j=0;j<7;j++) {
      box(d*2.55,4,j-2.72,4.7,.18,.25,0x2a3350);
      neon.box(d*2.55,3.899,j-2.72,3.72,.021,.14,0xfffcec);
    }
    neon.box(d*1.65,.008,1.28,.055,.012,7.4,0xffda35);
    for(let j=0;j<14;j++) box(d*1.86,.009,-2+j*.49,.16,.014,.3,0xfffaeb,-d*.45);
  }
  for(let i=0;i<22;i++) for(let j=0;j<18;j++) if((i+j)%2) box((i-10.5)*.5,0,1+(j-8.5)*.5,.494,.009,.494,0x2b374a);
  for(let j=0;j<3;j++) {
    const x=(j-1)*3.35,z=j===1?-2.11:.48,t=TRACKS[j];
    art.cyl(x,.095,z,1.18,1.27,.19,0x11162b,32);
    neon.cyl(x,.132,z,1.24,1.246,.038,t.color,32);
    phys.addCylinder(V(x,floor+.18,z),.18,1.15);
    const car=vehicle(PAINT[[1,2,0][j]],j+1);
    car.g.position.set(x,.202,z); car.g.rotation.y=Math.PI+(j-1)*.69; g.add(car.g);
    if(j!==1) {
      label(g,t.level+'   /   '+t.title,2.85,.46,x,1.57,z-1.12,0,t.color);
      neon.box(x,1.84,z-1.12,2.84,.047,.061,t.color);
    }
  }
  label(g,'KART CLUB',5.86,1.04,0,2.87,-3.365,0,lime);
  for(const d of [-1,1]) for(let j=0;j<10;j++) for(let i=0;i<4;i++)
    box(d*(2.77+.242*j),2.51+.242*i,-3.35,.241,.241,.04,(j+i)%2?0xf9fbff:0x0b1320);
  const board=new Panel(1500,760,3.14);
  board.mesh.position.set(0,.967,0);
  wall(0,.935,-.104,3.31,1.822,.16,0x0b1122); neon.box(0,1.84,-.04,3.31,.045,.12,0xd9fb52);
  g.add(board.mesh); art.finish(g); neon.finish(g,false);
  const back=portal(g,'hub',V(0,0,4.96),V(0,0,0));
  board.draw=()=>{
    const c=board.x;
    rect(c,0,0,1500,760,dark);
    for(let i=0;i<6;i++) for(let j=0;j<3;j++) if((i+j)%2===0) rect(c,37+18*i,38+18*j,18,18,lime);
    text(c,'SELECT A CIRCUIT',177,68,60,paper,'left',800,true);
    text(c,'3 LAPS    /    '+GRID+' KARTS',1453,68,32,muted,'right');
    const button=(id,caption,x,y,w,h,color,fn)=>{
      const hot=board.hot===id;
      rect(c,x,y,w,h,hot?paper:color);
      text(c,caption,x+w/2,y+h/2+1,34,hot||color!=='#39455e'?dark:paper,'center',w-17,true);
      board.spots.push({id,x,y,w,h,fn});
    };
    TRACKS.forEach((t,i)=>{
      const x=32+i*486, mid=x+232, m=club.news.get(t.key), n=gridCount(m);
      rect(c,x,134,464,510,'#202a41'); rect(c,x,134,464,7,t.color);
      text(c,'0'+(i+1)+'   /   '+t.level,x+21,182,29,t.color);
      text(c,Math.round(t.length)+' M',x+443,182,27,muted,'right');
      text(c,t.title,mid,239,44,paper,'center',430,true);
      trace(c,t,mid,346,300,129);
      const busy=m && m.phase!=='open';
      text(c,busy?(m.phase==='results'?'RESULTS':'RACING')+'   /   '+n+' DRIVERS':n+' / '+GRID+' ON GRID',mid,467,27,muted,'center');
      button('free'+i,'FREE DRIVE',x+10,499,444,65,'#39455e',()=>club.join(t,'free'));
      if(!busy && n<GRID) button('race'+i,n?'JOIN RACE':'ENTER GRID',x+10,575,444,69,t.color,()=>club.join(t,'grid'));
      else text(c,busy?'RACE IN PROGRESS':'GRID FULL',mid,608,28,t.color,'center');
    });
    text(c,'Join friends in this room or drive solo.',39,707,33,muted);
    button('exit','GAME MODES',1105,673,360,65,'#39455e',()=>club.arena.to('hub'));
  };
  board.refresh();
  return {g,floor,bg:0x151e32,board,back,spawn:()=>({p:V(0,floor+.97,1.88),yaw:0})};
}

export const clockTime=seconds=>{
  const t=Math.floor(seconds*100);
  return Math.floor(t/6000)+':'+String(Math.floor(t/100)%60).padStart(2,'0')+'.'+String(t%100).padStart(2,'0');
};
export function dashboard(scene) {
  const c=document.createElement('canvas'); c.width=1280;c.height=236;
  const x=c.getContext('2d'), map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace; map.generateMipmaps=false; map.minFilter=T.LinearFilter;
  const panel=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false,fog:false}));
  panel.visible=false; panel.renderOrder=44; scene.add(panel);
  let next=0;
  function show(dt,g,t,m,d,eye,gaze) {
    const vr=g.input.vr, aspect=window.innerWidth/window.innerHeight;
    const width=vr?1.04:Math.min(1.34,aspect*1.36);
    panel.scale.set(width,width*236/1280,1);
    panel.position.copy(eye).add(V(0,vr?-.47:-.626,-1).applyQuaternion(gaze));
    panel.visible=true;
    if((next-=dt)>0) return;
    next=.05;
    x.clearRect(0,0,1280,236);
    const ranks=classification(m), pos=ranks.findIndex(q=>q.id===d.id)+1;
    const k=d.k, n=ranks.length, free=d.mode==='free', done=d.mode==='done';
    const ready=vr?pads.name('heal'):'ENTER', exit=vr?pads.name('menu'):'X';
    const action=free?(m.phase==='open'?ready+'  JOIN GRID':'RACE RUNNING'):d.mode==='grid'?ready+'  START RACE':'';
    const controls=vr?'LEFT STICK  STEER    RT  GAS    LT  BRAKE    GRIP  DRIFT':'WASD  DRIVE    SPACE  DRIFT    V  VIEW    R  RESET';
    const hint=(action?action+'      ':'')+controls+'      '+exit+'  EXIT';
    const l=free?'FREE DRIVE':done?(d.finish?'FINISH   '+pos+' / '+n:'DNF'):'LAP   '+lap(t,k)+' / '+LAPS;
    rect(x,5,10,1270,212,'#0a1023ec'); rect(x,5,10,1270,7,t.color);
    if(!free && m.phase==='results') {
      text(x,t.title+'   /   RESULTS',39,49,39,t.color,'left',690,true);
      text(x,'BEST LAP   '+(d.best?clockTime(d.best):'--:--.--'),1234,49,32,muted,'right');
      ranks.forEach((r,i)=>{
        const u=40+612*Math.floor(i/3),y=98+(i%3)*45,col=r.id===g.net.me?lime:paper;
        text(x,'0'+(i+1),u,y,31,col);
        text(x,g.net.everyone().find(p=>p.id===r.id)?.name || 'MONKE',u+70,y,30,col,'left',286);
        text(x,r.finish?clockTime(r.finish):'DNF',u+560,y,32,col,'right');
      });
      map.needsUpdate=true; return;
    }
    trace(x,t,160,98,233,113,m.drivers,d.id);
    const speed=Math.round(Math.abs(k.v)*3.6);
    text(x,l,315,67,52,t.color,'left',290,true);
    text(x,free?'BEST   '+(d.best?clockTime(d.best):'--:--.--'):'POS   '+pos+' / '+n,316,133,37,paper);
    text(x,String(speed),789,81,89,paper,'right',175,true); text(x,'KM/H',800,98,29,muted);
    rect(x,635,136,251,12,'#344363'); rect(x,635,136,251*Math.min(1,k.boost?k.boost/1.2:k.charge/1.5),12,k.boost?lime:t.color);
    text(x,k.boost?'BOOST':k.charge>.46?'RELEASE!':k.skid?'DRIFT':t.level,1234,65,46,k.boost||k.charge>.46?lime:t.color,'right',313,true);
    text(x,clockTime(d.finish || (free?Math.max(0,d.clock-(d.start||0)):m.phase==='run'?m.time:0)),1234,133,40,paper,'right',303);
    text(x,hint,640,195,29,muted,'center',1225);
    map.needsUpdate=true;
  }
  return {panel,show};
}
export function status(m,d,name,vr) {
  const enter=vr?pads.name('heal'):'ENTER', ranks=classification(m), n=ranks.length;
  if(d.mode==='free') return '';
  if(m.phase==='results') {
    const winner=m.finishers[0];
    return (winner?name(winner.id)+' WINS':'TIME UP')+'   /   '+(d.finish?clockTime(d.finish):'DNF');
  }
  if(m.phase==='count') return String(Math.max(1,Math.ceil(COUNTDOWN-m.time)));
  if(m.phase==='open') return n+' ON GRID    /    '+enter+' TO START';
  if(d.finish) return 'FINISHED '+(ranks.findIndex(q=>q.id===d.id)+1)+' / '+n+'    '+clockTime(d.finish);
  if(m.time<1.35) return 'GO!';
  const ahead=ranks[0];
  return ahead && ahead.id!==d.id ? 'LEADER   '+name(ahead.id) : '';
}
