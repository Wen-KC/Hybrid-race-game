module.exports=async({p,pic})=>{
 const ev=(f,a)=>p.evaluate(f,a);
 for(const fpv of [0,1]){const n=x=>(fpv?'f-':'t-')+x;
  await ev(v=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();},fpv);
  await ev(()=>drive(s=>s.i===4&&s.phase==='station'&&s.q.done>720));await pic(n('row'));
 }
 // turning at the sleds, frame by frame, with the camera following in real time
 for(const [k,i,L] of [['push',1,1],['pull',2,1]])for(const fpv of [0,1]){
  await ev(([v])=>{const f=document.getElementById(v?'cam-fpv':'cam-tpv');f.checked=true;f.dispatchEvent(new Event('change'));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();},[fpv]);
  await ev(([i])=>drive(s=>s.i===i&&s.phase==='station'&&s.q.len===0&&s.q.done>11.6),[i]);
  // stick straight up only, as a person would
  for(let f=0;f<6;f++){const st=await ev(([f])=>{const c=Game.w,r=c.r.render;c.r.render=()=>{};World.draw=REAL;const G=Game,s=G.s;let k=0;const step=()=>{const h=G.held;if(s.q.len===0){const i=(B[0]||(B[0]=new Bot({seed:9}))).input(s,0,1/60);G.stick.x=i.x;G.stick.y=i.y;h.A=i.A;for(const [a,b] of [['pA','A'],['pL','L'],['pR','R'],['pC','C']])if(i[a])G.edge[b]=1}else{G.stick.x=0;G.stick.y=1;h.A=0}G.frame(1/60)};
    if(f===0)while(s.q.len===0&&k++<600)step();else while(k++<(s.q.on&&!s.q.turn?1:s.i===1?32:44))step();c.r.render=r;World.draw=()=>{};window.TT=(window.TT||0);const a=s.team[0],l=Sim.C.into(s.i,a.x,a.z);return [f,'x '+l.x.toFixed(1)+' z '+l.z.toFixed(1),'view '+(a.view*57.3).toFixed(0),'on '+s.q.on,'turn '+s.q.turn,document.getElementById('tip').textContent].join(', ')},[f]);console.log(k,fpv?'fpv':'tpv',st);
   await ev(()=>{World.draw=(w,s,dt,ui)=>REAL(w,s,.0001,ui);const c=Game.w;Game.frame(1/1e4);c.r.getContext().finish();World.draw=()=>{}});await p.screenshot({path:`/tmp/u-K-${k}-${fpv}-${f}.jpg`,type:'jpeg',quality:80});}
 }
};
