module.exports=async({p,pic})=>{
 console.log(await p.evaluate(()=>{document.getElementById('format-relay').click();return [document.getElementById('start').textContent,document.getElementById('legBox').hidden]}));
 await p.evaluate(()=>{document.getElementById('division-mixed').click();document.getElementById('team-ai').click();});await p.evaluate(()=>{World.draw=REAL;Game.frame(.01);World.draw=()=>{}});await p.screenshot({path:'/tmp/u-rmenu.jpg',type:'jpeg'});
 await p.evaluate(()=>{document.getElementById('leg-1').click();document.getElementById('leg-5').click();const l=document.getElementById('leg-1');l.scrollIntoView({block:'center'})});console.log(await p.evaluate(()=>[[...document.querySelectorAll('#legs input:checked')].map(x=>x.value).join(),document.getElementById('legNote').textContent,document.getElementById('teamNote').textContent]));await p.screenshot({path:'/tmp/u-rpick.jpg',type:'jpeg'});await p.evaluate(()=>document.getElementById('start').click());await p.screenshot({path:'/tmp/u-rcard0.jpg',type:'jpeg'});console.log('legs',await p.evaluate(()=>Game.s.legs.join('')+' me '+Game.s.me));console.log(await p.evaluate(()=>[Game.mode,Game.s.format,Game.s.me,Game.s.team.map(a=>a.sex+a.name+a.ctl).join()]));
 await p.evaluate(()=>{Game.shut();for(let i=0;i<60*8;i++)Game.frame(1/60)});await pic('watch');
 console.log(await p.evaluate(()=>{document.getElementById('skip').click();return [Game.s.act,Game.s.i,Game.s.tagT,Game.mode]}));await pic('tag');
 await p.evaluate(()=>drive(s=>s.act===s.me&&s.i===1&&s.phase==='station'&&s.q.done>3));await pic('push');
 await p.evaluate(()=>document.getElementById('view3').click());await pic('fpv');await p.evaluate(()=>document.getElementById('hold').click());await p.screenshot({path:'/tmp/u-rpause.jpg',type:'jpeg'});await p.evaluate(()=>{document.getElementById('cam-tpv').click();document.getElementById('resume').click()});
 await p.evaluate(()=>drive(s=>s.act===s.me&&s.i===2&&s.team[s.me].z>10));await pic('hand');
 await p.evaluate(()=>drive(s=>s.i===5&&s.act===s.me&&s.phase==='station'));console.log(await p.evaluate(()=>[Game.s.act,Game.s.i,Game.mode]));
 await p.evaluate(()=>drive(s=>s.act!==s.me&&s.i===6));await p.evaluate(()=>{document.getElementById('skip').click()});console.log(await p.evaluate(()=>[Game.s.done,Game.mode,Game.s.clock,Game.s.place,Game.s.team.map(a=>a.fin+' '+a.run)]));
 await p.evaluate(()=>{World.draw=REAL;const w=Game.w,r=w.r.render;w.r.render=()=>{};for(let i=0;i<60;i++)Game.frame(1/20);w.r.render=r.bind(w.r);World.draw=()=>{}});await pic('fin');
};

