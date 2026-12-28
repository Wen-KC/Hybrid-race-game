module.exports=async({p,pic})=>{
 const ev=(f,a)=>p.evaluate(f,a);
 await pic('menu');await ev(()=>{document.getElementById('toCamp').click()});await pic('camp');
 await ev(()=>{document.querySelectorAll('#sessions button')[0].click()});await pic('brief');
 await ev(()=>{Game.shut();drive(s=>s.dr.m>700)});await pic('zone2');console.log(await ev(()=>[document.getElementById('tip').textContent,document.getElementById('seg').innerText,Game.s.team[0].hr|0]));
 await ev(()=>{document.getElementById('hold').click()});await pic('pause');await ev(()=>{document.getElementById('resume').click()});
 await ev(()=>{drive(()=>false)});await p.waitForTimeout(1500);await pic('tend');console.log(await ev(()=>[Game.mode,document.getElementById('tend').hidden,localStorage.getItem('hybrid-race.athlete')]));
 // race stations
 for(const fpv of [0,1]){
  await ev(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();},fpv);const n=x=>(fpv?'f-':'t-')+x;
  await ev(()=>drive(s=>s.phase==='station'&&s.i===0&&s.q.done>430));await pic(n('ski'));
  await ev(()=>drive(s=>s.team[0].wet||(s.i===1&&s.team[0].where==='zone'&&s.team[0].run>s.team[0].zi&&Sim.goal(s,0).away<9)));await pic(n('out'));
  await ev(()=>drive(s=>s.i===3&&s.phase==='station'&&s.q.done>14));await pic(n('burpee'));
  await ev(()=>drive(s=>s.i===4&&s.phase==='station'&&s.q.done>720));await pic(n('row'));
 }
};
