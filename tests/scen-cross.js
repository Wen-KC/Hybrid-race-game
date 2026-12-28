// how smoothly picture and athlete go through the arches: the biggest move in one frame, track, crossing, transition zone
module.exports=async({p})=>{for(const fpv of [0,1]){
 await p.evaluate(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut()},fpv);
 const r=await p.evaluate(()=>{const c=Game.w,rr=c.r.render,o={};let L=null,warm=0,since=99,w0='';c.r.render=()=>{};World.draw=(w,s,dt,ui)=>{window.LU=ui};window.LU=null;const PB=new Bot({seed:3,err:.05});
  const rec=(k,v)=>{const q=o[k]=o[k]||{n:0,cam:0,man:0,yaw:0};q.n++;q.cam=Math.max(q.cam,v[0]);q.man=Math.max(q.man,v[1]);q.yaw=Math.max(q.yaw,v[2])};
  const ang=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));let cross=0;
  drive(s=>{const a=s.team[0];if(!(s.i===1&&a.run===1&&(a.where==='zone'||a.dist>Sim.runLen(1)-40)||s.i===2&&(a.where==='zone'||a.dist<60))){L=null;warm=0;w0='';return s.i===2&&a.where==='track'&&a.dist>60}
   if(s.phase==='station'){L=null;warm=0;return false}
   if(!window.LU){L=null;return false}REAL(c,s,1/60,window.LU);const R=c.team[0].root.position,C=c.cam.position,d=new THREE.Vector3();c.cam.getWorldDirection(d);const y=Math.atan2(d.x,-d.z);
   if(w0&&w0!==a.where){since=0;cross++}w0=a.where;since++;warm++;if(L&&warm>60)rec(since<30?'crossing':a.where,[Math.hypot(C.x-L[0],C.z-L[1]),Math.hypot(R.x-L[2],R.z-L[3]),ang(y,L[4])]);L=[C.x,C.z,R.x,R.z,y];return false});
  c.r.render=rr.bind(c.r);o.cross=cross;return o});
 console.log(fpv?'first person':'third person',JSON.stringify(r,(k,v)=>typeof v==='number'?+v.toFixed(3):v))}};
