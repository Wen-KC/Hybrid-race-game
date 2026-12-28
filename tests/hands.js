const {GAME}=require('./lib.js');
// A player who only has a stick or arrow keys: forward, back and turn. The computer athlete says where to go, this turns it into thumbs.
// node hands.js [mode stick|keys] [help 1|0] [venues or "some"] [format] [K]
require(GAME+'/sim.js');const Bot=require(GAME+'/ai.js'),S=Sim,V=require(GAME+'/venues.js')||globalThis.Venues;
const [,,mode='stick',help='1',vs='some',format='solo',K='8']=process.argv,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hands=(s,a,i,m)=>{ // m: memory
 if(mode==='pilot')return Bot.thumbs(s,a,i);
 const keys=mode==='keys',at=s.phase==='station'&&S.worker(s)===a,o=Object.assign({},i,{help:+help});
 if(at&&s.q.on||(at&&!['alt','rope'].includes(S.STATIONS[s.i].type))){o.t=0;if(at&&S.STATIONS[s.i].type==='carry')o.t=i.x;if(at&&s.q.turn&&!+help){const to=(S.STATIONS[s.i].type==='alt')===!(s.q.len%2)?0:Math.PI,d=S.wrap(to+S.C.B[s.i].r-a.view);o.t=keys?Math.sign(d):clamp(d*2,-1,1)}return o}
 let turn,go=1;
 if(a.where==='track'){const want=clamp(i.x*1.1,-1.1,1.1);turn=S.wrap(want-a.hd);if(+help&&Math.abs(i.x)<.12&&Math.abs(a.hd)<1.2)turn=0;go=i.y}
 else{const d=Math.hypot(i.x,i.y);if(d<.03){o.x=0;o.t=0;o.y=0;return o}turn=Math.atan2(i.x,i.y);go=Math.abs(turn)>1?0:Math.min(1,d*1.2);if(+help&&Math.abs(turn)<.25&&!m.fix)turn=0}
 if(mode==='lazy'&&a.where==='zone'){const g=S.goal(s,s.team.indexOf(a));if(!(g&&g.end&&Math.hypot(a.x-g.end.x,a.z-g.end.z)<1.6)){turn=0;go=1}}
 let t=clamp(turn*(keys?9:2.2),-1,1);if(keys)t=Math.abs(turn)<.09?0:Math.sign(turn);else if(Math.abs(t)<.06)t=0;
 o.t=t;o.x=t;o.y=keys?(go>.3?1:go<-.3?-1:Math.abs(go)<.05?0:(m.n=(m.n||0)+1)%3===0?Math.sign(go):0):go;return o};
module.exports={hands};
if(require.main===module){const list=vs==='some'?['birmingham','hong-kong','atlanta','las-vegas','london-excel','beijing','brisbane','bangkok']:vs==='all'?V.CITIES.map(v=>v.id):vs.split(',');let bad=0;
for(const venue of list){const mk=()=>S.create({seed:5,venue,format,K:+K,lv:process.env.LV?{v:+process.env.LV,e:+process.env.LV,s:+process.env.LV,a:+process.env.LV}:undefined}),r=[];
 for(const human of [0,1]){const s=mk(),b=s.team.map((a,i)=>new Bot({seed:11+i})),m={},log=[];let n=0,last=0,same=0,stuck='';while(!s.done&&n++<130000){const i=s.team.map((a,k)=>{const x=b[k].input(s,k,1/60);return human&&k===s.me?hands(s,a,x,m):x});S.step(s,i,1/60);for(const e of s.ev)if(e.kind==='pen'||e.kind==='bad')log.push(e.text+(e.kind==='pen'?' ('+['ski','push','pull','burpee','row','carry','lunge','wall','fin'][s.team[s.me].zi]+')':''));s.ev.length=0;const p=Math.floor(S.progress(s)*50);if(p===last)same++;else{same=0;last=p}if(same>3000){const a=s.team[s.me];stuck=`STUCK ${s.phase} ${s.i} ${a.where} run${a.run} zi${a.zi} dist${a.dist.toFixed(1)}/${S.runLen(Math.min(7,a.run)).toFixed(1)} d${a.d.toFixed(2)} hd${a.hd.toFixed(2)} x${a.x.toFixed(1)} z${a.z.toFixed(1)} view${a.view.toFixed(2)} in ${JSON.stringify(i[s.me])} goal ${JSON.stringify(S.goal(s,s.me))}`;break}}r.push({t:s.clock,pen:s.pen,zone:s.zoneT,runs:s.runs.reduce((a,b)=>a+b,0),stuck,log,n})}
 const [a,h]=r;if(h.stuck||h.pen>a.pen+15)bad++;console.log(`${venue.padEnd(14)} bot ${S.fmt(a.t)} pen${a.pen} | hands ${S.fmt(h.t)} pen${h.pen} runs ${S.fmt(h.runs)}/${S.fmt(a.runs)} zone ${S.fmt(h.zone)}/${S.fmt(a.zone)} ${h.stuck} ${h.log.slice(0,5).join('; ')}`)}
console.log(bad+' bad of '+list.length)}
