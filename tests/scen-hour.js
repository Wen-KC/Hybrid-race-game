// under 60 minutes: the goal note, the forecast on the way, the badge, the ranking with levels and plans
module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),txt=q=>ev(q=>{const e=document.querySelector(q);return e&&e.checkVisibility()?e.innerText.replace(/\n+/g,' | '):'-'},q);
 const setLv=l=>ev(l=>{localStorage.setItem('hybrid-race.athlete',JSON.stringify({v:1,lv:{s:l,a:l,e:l,v:l},week:1,done:[0,0,0],block:2,n:30}))},l);
 console.log('level 3 note:',await txt('#aim'),'| shelf',await txt('#shelf'));await ev(()=>document.getElementById('aim').scrollIntoView({block:'center'}));await pic('aim3');
 await setLv(9.6);await p.reload();await p.waitForFunction(()=>window.Game&&Game.mode==='menu',null,{timeout:60000});
 console.log('level 9.6 note:',await txt('#aim'));for(const e of ['elite','asia','worlds']){await ev(e=>document.getElementById('event-'+e).click(),e);console.log(e,await txt('#aim'),'| gate',(await txt('#gate')).slice(0,60))}await ev(()=>document.getElementById('event-city').click());
 await ev(()=>{if(!window.REAL){window.REAL=World.draw}World.draw=()=>{};window.paint=()=>{World.draw=(w,s,dt,ui)=>REAL(w,s,.05,ui);const c=Game.w;c.camInit=false;Game.frame(1/1e4);c.camInit=false;Game.frame(1/1e4);c.r.getContext().finish();World.draw=()=>{}}});
 await ev(()=>{document.getElementById('startSim').click();let n=0;while(Game.mode!=='race'&&n++<600)Game.frame(1/60)});
 const run=src=>ev(src=>{const f=new Function('s','a','return '+src);let n=0;while(!f(Game.s,Game.s.team[Game.s.me])&&n++<90000&&Game.mode==='race')Game.frame(1/60)},src);
 await ev(()=>{Game.s.wish=.97});await run("s.i===2&&s.phase==='station'&&s.q.on");console.log('at sled pull:',await txt('#pace'),'|',await txt('#tip'));await pic('mid');
 await run("a.where==='track'&&a.run===3&&a.dist>100");await ev(()=>{document.getElementById('kM').click();for(let i=0;i<30;i++)Game.frame(1/60)});console.log('in control:',await txt('#pace'),'|',await txt('#kM'));await pic('own');await ev(()=>{document.getElementById('kM').click()});
 await run('s.done');await ev(()=>{for(let i=0;i<120;i++)Game.frame(1/60)});await ev(()=>{const b=document.getElementById('after');if(b&&b.checkVisibility())b.click()});await p.waitForTimeout(300);
 console.log('result:',await ev(()=>['verdict','total','story'].map(k=>document.getElementById(k).textContent).join(' | ')));console.log('awards:',await txt('#awards'));console.log('board:',(await txt('#board')).slice(0,420));
 await p.screenshot({path:'/tmp/u-hr-res.jpg',type:'jpeg',quality:82});await ev(()=>document.getElementById('awards').scrollIntoView());await p.screenshot({path:'/tmp/u-hr-aw.jpg',type:'jpeg',quality:82});await ev(()=>document.getElementById('board').scrollIntoView());await p.screenshot({path:'/tmp/u-hr-board.jpg',type:'jpeg',quality:82});
 await ev(()=>{document.getElementById('change').click();document.getElementById('shelf').scrollIntoView({block:'center'})});console.log('shelf',await txt('#shelf'));await p.screenshot({path:'/tmp/u-hr-shelf.jpg',type:'jpeg',quality:82});
};
