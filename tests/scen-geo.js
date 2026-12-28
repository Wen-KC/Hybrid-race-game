module.exports=async({p,pic})=>{const T=q=>p.evaluate(q=>document.querySelector(q).innerText.replace(/\n+/g,' | '),q);
 const full=async n=>{await p.evaluate(()=>{const m=document.getElementById('menu');m.scrollTop=0});await pic(n)};
 await full('menu');await p.evaluate(()=>{document.getElementById('menu').scrollTop=520});await pic('menu2');await p.evaluate(()=>{document.getElementById('rank').open=true;document.getElementById('menu').scrollTop=9999});await pic('menu3');
 for(const e of ['elite','asia','worlds']){await p.evaluate(e=>document.getElementById('event-'+e).click(),e);console.log(e,await T('#gate'),'|| start:',await T('#start'),await p.evaluate(()=>[start.disabled,town.value,[...town.options].map(o=>o.text).join('; ')]))}
 await full('locked');await p.evaluate(()=>document.getElementById('event-city').click());
 await p.selectOption('#land','Japan');console.log(await p.evaluate(()=>[land.value,town.value,town.options.length,hallName.textContent,lapNote.textContent,source.textContent,lenFull.textContent,lenFast.textContent]));
 await p.selectOption('#land','United States');await p.selectOption('#town','las-vegas');await p.waitForTimeout(400);console.log(await p.evaluate(()=>[town.value,Game.s.venue,hallName.textContent,lapNote.textContent]));
 await p.evaluate(()=>document.getElementById('division-men').click());await p.evaluate(()=>document.getElementById('len-fast').click());await p.click('#start');await pic('card');console.log(await T('#card .sheet'));
 await p.evaluate(()=>drive(s=>s.i===0&&s.team[0].where==='track'&&s.team[0].dist>60));await pic('run');console.log(await T('#seg'),'|',await T('#tip'));
 const tips=await p.evaluate(()=>{const seen=new Set();drive(s=>{const t=document.getElementById('tip').textContent+' ## '+document.getElementById('seg').innerText.replace(/\n/g,' ').replace(/\d+ m,/,'');if(s.team[0].where==='track'||s.team[0].where==='zone')seen.add(t);return s.i===2&&s.phase==='run'&&s.team[0].dist>30});return [...seen]});console.log(tips.join('\n'));
 await p.evaluate(()=>drive(s=>s.i===3&&s.phase==='run'&&s.team[0].where==='zone'&&s.team[0].lap));await pic('zone');
 await p.evaluate(()=>drive(()=>false));console.log(await p.evaluate(()=>Game.mode));await p.evaluate(()=>{for(let i=0;i<400;i++)Game.frame(1/60)});await p.waitForTimeout(5600);await pic('end');console.log(await T('#end .sheet'));
 console.log(await p.evaluate(()=>[localStorage['hybrid-race.rank'],localStorage['hybrid-race.last'],document.documentElement.scrollWidth]));
 await p.evaluate(()=>{const r=()=>({e:'city',v:'birmingham',p:1,pts:105,at:Date.now()});localStorage['hybrid-race.rank']=JSON.stringify({'solo/men':[r(),r(),r(),r()]})});await p.reload();await p.waitForFunction(()=>window.Game,null,{timeout:40000});await p.evaluate(()=>document.getElementById('event-worlds').click());console.log(await T('#events'),'| start:',await T('#start'),await T('#rankHead'),await p.evaluate(()=>[start.disabled,town.value,hallName.textContent]));
 await p.evaluate(()=>{document.getElementById('menu').scrollTop=0});await p.waitForTimeout(500);await p.evaluate(()=>Game.frame(.01));await p.screenshot({path:'/tmp/u-open.jpg',type:'jpeg'});
};
