module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),log=await ev(()=>{window.addEventListener('error',e=>(window.ERR=window.ERR||[]).push(e.message));return 1});
 for(const fpv of [0,1]){const n=x=>(fpv?'f-':'t-')+x;
  await ev(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();},fpv);
  await p.waitForFunction(()=>Game.mode==='run'||Game.mode==='race'||Game.s&&Game.s.t>=0,null,{timeout:30000}).catch(()=>{});
  await ev(()=>drive(s=>s.team[0].where==='track'&&s.team[0].dist>120));await pic(n('track'));
  await ev(()=>drive(s=>{const a=s.team[0];return a.where==='zone'&&a.zi===1&&a.lap&&a.speed>2.75}));await pic(n('zone'));
  await ev(()=>drive(s=>s.i===1&&s.phase==='station'&&s.q.on&&s.q.done>5));await pic(n('push'));
  await ev(()=>drive(s=>s.i===2&&s.team[0].where==='zone'&&s.phase!=='station'&&Math.hypot(...['x','z'].map(k=>s.team[0][k]-Sim.markOf(s,2,s.team[0])[k]))<5));await pic(n('pull0'));
  await ev(()=>drive(s=>s.i===2&&s.phase==='station'&&s.q.on&&!s.q.turn&&s.q.done>6));await pic(n('pull'));
  await ev(()=>drive(s=>s.i===3&&s.team[0].where==='zone'&&s.phase!=='station'&&Math.hypot(...['x','z'].map(k=>s.team[0][k]-Sim.markOf(s,3,s.team[0])[k]))<5));await pic(n('burp0'));
  await ev(()=>drive(s=>s.i===3&&s.phase==='station'&&s.q.done>4));await pic(n('burpee'));
 }
 console.log('errors',await ev(()=>window.ERR||0));
};
