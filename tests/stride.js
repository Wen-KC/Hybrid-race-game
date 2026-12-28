const {GAME}=require('./lib.js');
// In the transition zone the legs must turn over and the body must face the way it runs, just as on the track. node stride.js
const G=GAME;require(G+'/sim.js');const Bot=require(G+'/ai.js'),S=Sim;let bad=0;
for(const [mode,format] of [['thumbs','solo'],['bot','solo'],['thumbs','doubles'],['thumbs','relay']])for(const venue of ['birmingham','atlanta']){const s=S.create({seed:5,venue,format,K:8}),b=s.team.map((_, i)=>new Bot({seed:11+i})),R={track:[0,0,0,0],zone:[0,0,0,0]};let n=0;
 while(!s.done&&n++<200000){const p=s.team.map(a=>[a.x,a.z,a.stride,a.where]);S.step(s,s.team.map((a,k)=>{const x=b[k].input(s,k,1/60);return mode==='thumbs'?Bot.thumbs(s,a,x):x}),1/60);s.ev.length=0;s.enter=null;if(s.phase==='station')continue;
  s.team.forEach((a,k)=>{const q=p[k];if(q[3]!==a.where)return;const d=Math.hypot(a.x-q[0],a.z-q[1]);if(d<.05||d>.4)return;const r=R[a.where];r[0]+=d;r[1]+=a.stride-q[2];const o=Math.abs(S.wrap(Math.atan2(a.x-q[0],-(a.z-q[1]))-a.h));r[2]++;if(o>.6)r[3]++})}
 const L=k=>R[k][0]/R[k][1],off=R.zone[3]/R.zone[2],ok=L('zone')>1.8&&L('zone')<5.2&&off<.08;if(!ok)bad++;console.log(ok?'pass':'FAIL',mode,format,venue,'metres a stride: track',L('track').toFixed(2),'zone',L('zone').toFixed(2),' body off the way it runs',(off*100).toFixed(1)+'% (track '+(R.track[3]/R.track[2]*100).toFixed(1)+'%)')}
console.log(bad+' bad');
