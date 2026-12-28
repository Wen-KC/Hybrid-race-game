module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a);const W=await ev(()=>innerWidth);
 await ev(()=>{window.go=(f,rec)=>{const G=Game,s=G.s;window.PB=window.PB||new Bot({seed:3,err:.05});let k=0,d=World.draw;const c=()=>G.w;if(rec){const rr=c().r.render;c().r.render=()=>{};World.draw=(w,s,dt,ui)=>REAL(w,s,dt,ui);window.__r=rr}
   while(k++<90000&&!f(s)){if(!document.getElementById('card').hidden)G.shut();G.input=null;const a=s.team[s.me];const i=Bot.thumbs(s,a,PB.input(s,s.me,1/60));i.help=1;Sim.step(s,s.team.map((x,n)=>n===s.me?i:{}),1/60);s.ev.length=0;s.enter=null;if(rec){REAL(c(),s,1/60,G.ui||window.LASTUI||{run:1});rec(s,c(),a)}}
   if(rec){c().r.render=window.__r;World.draw=d}return k};const R0=World.draw;});
 for(const fpv of [0,1]){const n=x=>(fpv?'f-':'t-')+x;
  await ev(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();},fpv);
  await ev(()=>go(s=>s.team[0].where==='track'&&s.team[0].run===1&&s.team[0].dist>Sim.runLen(1)-14));await pic(n('r0'));
  for(const [k,z] of [[1,'a'],[2,'b']]){await ev(()=>{let m=0;go(s=>{const a=s.team[0];return a.where==='zone'&&a.zi===1&&++m>12})});if(k===1)await pic(n('r1'))}
  await ev(()=>{let m=0;go(s=>++m>40)});await pic(n('r2'));
  await ev(()=>go(s=>s.i===2&&s.phase!=='station'&&s.team[0].where==='zone'));await ev(()=>{let m=0;go(s=>++m>50)});await pic(n('r3'));
  await ev(()=>{let m=0;go(s=>++m>45)});await pic(n('r4'));
  await ev(()=>go(s=>s.team[0].where==='track'));await ev(()=>{let m=0;go(s=>++m>8)});await pic(n('r5'));
 }
 console.log('ok');
};
