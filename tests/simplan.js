const {GAME}=require('./lib.js');
// Every session of the programme played by Simulate alone.
require(GAME+'/sim.js');const Bot=require(GAME+'/ai.js'),S=Sim,T=require(GAME+'/train.js');let p=T.fresh(),stuck=0,n=0;
for(let block=0;block<2;block++)for(let w=1;w<=12;w++){for(let i=0;i<3;i++){const x=T.session(w,i),s=S.create({seed:3+w*3+i,venue:process.argv[2]||'birmingham',division:'men',lv:p.lv,drill:{name:x.name,blocks:x.blocks,heavy:x.heavy,auto:1}}),b=new Bot({seed:9+n++,err:.06});let k=0;while(!s.done&&k++<90000){S.step(s,[Bot.thumbs(s,s.team[0],b.input(s,0,1/60))],1/60);s.ev.length=0}if(!s.done){stuck++;console.log('stuck',w,i,s.dr.k,s.phase,s.i)}const r=T.finish(p,x,s.dr.score||0);p=r.p;if(process.argv[3])console.log(w,x.name,(s.dr.score*100).toFixed(0)+'%',(k/60).toFixed(0)+' s')}
 if(w%2===0||w===12)console.log('block',block+1,'week',w,T.KEYS.map(k=>k+' '+p.lv[k].toFixed(1)).join('  '))}
console.log(stuck+' stuck');
