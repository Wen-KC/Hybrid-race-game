module.exports=async({p,pic})=>{
 await p.evaluate(()=>{Game.start({format:'doubles',division:'mixed',sex:'m',build:'hybrid',K:8,mates:'ai'});Game.shut()});
 await p.evaluate(()=>drive(s=>s.team[0].dist>60));await pic('run');
 await p.evaluate(()=>{let i=0;while(Game.mode!=='card'&&i++<9000){const s=Game.s,b=B[s.me].input(s,s.me,1/60);Game.stick.x=b.x;Game.stick.y=b.y;Game.held.U=b.U;Game.held.D=b.D;Game.frame(1/60)}});await pic('card');
 await p.evaluate(()=>drive(s=>s.phase==='station'&&s.i===1&&s.q.on&&s.q.done>14));await pic('push');
 console.log(await p.evaluate(()=>{const s=Game.s;Game.edge.S=1;for(let i=0;i<90;i++)Game.frame(1/60);return [s.work,s.swaps,s.me]}));await pic('swap');
 await p.evaluate(()=>drive(s=>s.phase==='station'&&s.i===7&&s.q.done>30));await p.evaluate(()=>{Game.edge.S=1;for(let i=0;i<60*12;i++)Game.frame(1/60)});await pic('wall');
 await p.evaluate(()=>drive(s=>s.done));await p.evaluate(()=>{for(let i=0;i<150;i++)Game.frame(1/60)});await p.evaluate(()=>{World.draw=REAL;const w=Game.w,r=w.r.render;w.r.render=()=>{};for(let i=0;i<60;i++)Game.frame(1/20);w.r.render=r.bind(w.r);World.draw=()=>{}});await pic('fin');
 await p.waitForTimeout(5400);await p.screenshot({path:'/tmp/u-mend.jpg',type:'jpeg'});await p.evaluate(()=>{document.getElementById('end').scrollTop=620});await p.screenshot({path:'/tmp/u-mend2.jpg',type:'jpeg'});console.log(await p.evaluate(()=>document.querySelector('#end .sheet').innerText));
};
