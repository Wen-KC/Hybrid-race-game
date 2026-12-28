module.exports=async({p,pic})=>{
 await p.evaluate(()=>{Game.start({format:'solo',division:'women',build:'hybrid',K:14,sex:'f'});Game.shut()});
 console.log(await p.evaluate(()=>{const c=Game.w,r=c.r.render;let n=0;c.r.render=()=>{};World.draw=REAL;const s=Game.s;drive(s=>s.team[0].dist>30);const t=performance.now();for(let i=0;i<200;i++)Game.frame(1/60);c.r.render=r;World.draw=()=>{};return 'JS per frame ms '+((performance.now()-t)/200).toFixed(2)}));
 await p.evaluate(()=>drive(s=>s.i===2&&s.phase==='station'));
 await p.evaluate(()=>{const G=Game;G.stick.y=0});await pic('line');
 await p.evaluate(()=>{const s=Game.s;if(Game.mode==='card')Game.shut();let k=0;while(!s.dq&&k++<6000){const a=s.team[0],g=Sim.C.arch.out,nr=Math.hypot(a.x-g.x,a.z-g.z)<2.6&&Math.abs((a.x-g.x)*g.dx+(a.z-g.z)*g.dz)<.8,w=nr?{x:g.x-g.nx*2,z:g.z-g.nz*2}:Sim.C.way('o2',a.x,a.z),dx=w.x-a.x,dz=w.z-a.z,c=Math.cos(a.view),q=Math.sin(a.view);Game.stick.x=Math.max(-1,Math.min(1,c*dx+q*dz));Game.stick.y=Math.max(-1,Math.min(1,q*dx-c*dz));Game.frame(1/60)}});await pic('dq');
 await p.evaluate(()=>drive(s=>s.done));await p.evaluate(()=>{World.draw=REAL;const w=Game.w,r=w.r.render;w.r.render=()=>{};for(let i=0;i<60;i++)Game.frame(1/20);w.r.render=r.bind(w.r);World.draw=()=>{}});await pic('dqfin');
 await p.waitForTimeout(5400);await p.screenshot({path:'/tmp/u-qdqend.jpg',type:'jpeg'});console.log((await p.evaluate(()=>document.querySelector('#end .sheet').innerText)).slice(0,420));
 await p.evaluate(()=>{document.getElementById('end').scrollTop=0;document.getElementById('change').click();Game.frame(.1)});await pic('menu2');console.log(await p.evaluate(()=>document.getElementById('last').innerText));
};
