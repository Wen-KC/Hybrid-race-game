module.exports=async({p,pic})=>{
 const ev=(f,a)=>p.evaluate(f,a);
 await ev(()=>{window.go=(v,o)=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start(Object.assign({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'},o));Game.shut();};});
 for(const v of [0,1]){const n=x=>(v?'f-':'t-')+x;
  await ev(v=>{go(v)},v);
  await ev(()=>drive(s=>s.i===1&&s.phase==='station'&&s.q.len===1&&s.q.done>16));await pic(n('push'));
  await ev(()=>drive(s=>s.i===2&&s.phase==='station'&&s.q.on&&s.q.done>7&&s.q.drive&&s.q.m>.5&&s.q.pile>.4));
  await ev(()=>{const e=document.getElementById('rope');const r=e.getBoundingClientRect();const P=(t,x,y)=>e.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true,cancelable:true}));Game.lift('A');P('pointerdown',r.left+90,r.top+20);P('pointermove',r.left+92,r.top+80)});await pic(n('pull'));
  // over to the water, by hand
  await ev(()=>{const e=document.getElementById('rope');e.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true}));drive(s=>s.i===3&&s.phase==='run'&&s.team[0].run>s.team[0].zi);Game.lift('A');const s=Game.s,a=s.team[0],w=s.C?.water||Sim.C.water;const sd=(a.x-w.x)*w.nx+(a.z-w.z)*w.nz<0&&w.back?-1.1:1.5;window.SD=sd;let k=0;while(!a.wet&&k++<900){const x=w.x+w.nx*sd,z=w.z+w.nz*sd,dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz)||1,c=Math.cos(a.view),q=Math.sin(a.view);Game.stick.x=(c*dx+q*dz)/d;Game.stick.y=(q*dx-c*dz)/d;Game.frame(1/60)}Game.stick.x=0;Game.stick.y=0;const t=Math.atan2(-w.nx*sd,w.nz*sd);for(let i=0;i<30;i++)Game.frame(1/60);a.view=a.h=t;});await pic(n('water'));console.log(await ev(()=>{const a=Game.s.team[0];return ['wet',a.wet,'burn',a.burn.toFixed(0),'legs',a.legs.toFixed(0),document.getElementById('tip').textContent,document.getElementById('actName').textContent,document.getElementById('kA').hidden].join(' ')}));
  await ev(()=>{const a=Game.s.team[0];Game.press('A');for(let i=0;i<48;i++)Game.frame(1/60)});await pic(n('drink'));await ev(()=>{for(let i=0;i<70;i++)Game.frame(1/60)});console.log(await ev(()=>{Game.lift('A');const a=Game.s.team[0];return ['cups',a.sips,'burn',a.burn.toFixed(0),'legs',a.legs.toFixed(0),'pen',Game.s.pen,document.getElementById('tip').textContent].join(' ')}));
 }
 for(const v of [0,1]){await ev(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));document.getElementById('hold').click();document.getElementById('quit').click();document.getElementById('toCamp').click();document.querySelectorAll('#sessions button')[2].click();Game.shut();drive(s=>s.dr.c===2)},v);await pic((v?'f-':'t-')+'cones');}
 await ev(()=>drive(s=>s.dr.k===1&&s.phase==='station'&&s.q.done>66));await pic('t-drill');
};
