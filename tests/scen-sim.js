module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),run=n=>ev(n=>{for(let i=0;i<n;i++)Game.frame(1/60)},n),st=async t=>console.log(t,await ev(()=>{const s=Game.s,a=s.team[s.me],h=document.getElementById('hud');return `${Game.mode} ${s.phase}${s.i} ${a.where} dist ${a.dist.toFixed(0)} hd ${a.hd.toFixed(2)} | ${document.getElementById('seg').innerText.replace(/\n/g,' / ')} | ${document.getElementById('tip').textContent} | turn "${h.dataset.turn||''}" | `+['kM','kX','kZ','kA','kL','kC','stick'].filter(k=>!document.getElementById(k).hidden).map(k=>k+':'+document.getElementById(k).innerText.replace(/\n/g,' ')).join(', ')}));
 // the plan, and a session that plays itself
 await ev(()=>document.getElementById('toCamp').click());await pic('plan');await ev(()=>document.querySelectorAll('#sessions .plan')[1].querySelectorAll('button')[1].click());await st('sim session');
 for(const k of [30,60,60]){await run(k);await st('  ..');}await pic('simset');
 console.log('frames to the end',await ev(()=>{let n=0;while(Game.mode==='race'&&n++<9000)Game.frame(1/60);return n}));await p.waitForTimeout(1500);await pic('simend');console.log(await ev(()=>[document.getElementById('tHead').textContent,document.getElementById('tTotal').textContent,document.getElementById('tStory').textContent,document.getElementById('tNext').textContent,localStorage.getItem('hybrid-race.athlete')].join(' | ')));
 await ev(()=>document.getElementById('tSim').click());await run(40);await st('chained');await ev(()=>document.getElementById('kZ').click());await ev(()=>{let n=0;while(Game.mode==='race'&&n++<3000)Game.frame(1/60)});await p.waitForTimeout(1500);console.log('skipped',await ev(()=>Game.mode+' '+document.getElementById('tTotal').textContent));
 // take control of a session
 await ev(()=>{document.getElementById('tPlan').click();document.querySelectorAll('#sessions .plan')[0].querySelectorAll('button')[1].click()});await run(40);await st('zone 2, simulated');await pic('simrun');await ev(()=>document.getElementById('kM').click());await run(20);await st('taken over');await ev(()=>{document.getElementById('hold').click();document.getElementById('quit').click()});
 await ev(()=>{document.getElementById('campBack').click();Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'})});await run(230);
 // sled: choose a side by hand
 await ev(()=>{Game.setAuto(false);drive(s=>s.i===1&&s.q.len===1&&!s.q.on);Game.lift('A');Game.lift('L');Game.lift('R');Game.frame(1/60);Game.frame(1/60)});await st('length done');await pic('pick');
 const go=(x,y,n)=>ev(([x,y,n])=>{Game.stick.x=x;Game.stick.y=y;for(let i=0;i<n;i++)Game.frame(1/60)},[x,y,n]);
 await go(-1,.4,26);await st('left');await pic('side1');await go(0,1,40);await st('up');await pic('side2');await go(0,1,30);await st('up');await pic('side3');await go(0,1,50);await st('up');await pic('side4');await go(0,0,40);await st('facing');await pic('side5');
 console.log('pick',await ev(()=>Game.s.q.pick));
 // out arch by hand
 await ev(()=>{drive(s=>s.i===2&&s.team[0].where==='zone'&&Math.hypot(s.team[0].x-Sim.C.arch.out.x,s.team[0].z-Sim.C.arch.out.z)<2.2);Game.lift('A');Game.frame(1/60)});await go(0,1,10);await st('at OUT');await pic('out1');
 console.log(await ev(()=>{let n=0;const a=Game.s.team[0];while(a.where==='zone'&&n++<200){Game.stick.y=1;Game.frame(1/60)}Game.frame(1/60);return n}));await st('out');await pic('out2');await go(.8,.8,14);await st('turn');await pic('out3');
 // in arch by hand
 await ev(()=>{const a=Game.s.team[0];drive(s=>a.dist>Sim.runLen(2)-13);Game.lift('A')});await go(0,1,20);await st('near IN');await pic('in1');
 console.log(await ev(()=>{let n=0;const a=Game.s.team[0];while(a.where==='track'&&n++<200){Game.stick.y=1;Game.stick.x=a.dist>Sim.runLen(2)-6?-.8:0;Game.frame(1/60)}Game.stick.x=0;return n+' '+a.where+' dist '+a.dist.toFixed(1)+'/'+Sim.runLen(2).toFixed(1)}));await ev(()=>Game.shut());await go(0,1,6);await st('in');await pic('in2');
};
