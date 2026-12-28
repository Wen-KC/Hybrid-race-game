require('../site/play/sim.js');const Bot=require('../site/play/ai.js'),S=Sim;let bad=0;const ok=(n,c,x)=>{console.log((c?'pass ':'FAIL ')+n+(x!==undefined?'  ['+x+']':''));if(!c)bad++};
const mk=o=>{const s=S.create(Object.assign({seed:5,venue:process.env.V||'birmingham'},o));s.bots=s.team.map((a,i)=>new Bot({seed:11+i}));s.all=[];return s};
const clampx=v=>Math.max(-1,Math.min(1,v));
const run=(s,until,over,max)=>{let n=0;while(!s.done&&n++<(max||200000)&&!until(s)){const i=s.team.map((a,k)=>a.ctl==='net'?null:s.bots[k].input(s,k,1/60));if(over)over(s,i,n);S.step(s,i,1/60);for(const e of s.ev)s.all.push(e.kind+': '+e.text);s.ev.length=0}return n};
const has=(s,t)=>s.all.some(x=>x.includes(t)), me=s=>s.team[s.me];
const steer=(a,o,x,z)=>{const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz)||1,c=Math.cos(a.view),q=Math.sin(a.view),g=Math.min(1,.35+d)/d;o.x=(c*dx+q*dz)*g;o.y=(q*dx-c*dz)*g;};
// walk out through one arch on purpose
const leave=(s,a,o,g,key)=>{if(Math.hypot(a.x-g.x,a.z-g.z)<2.6&&Math.abs((a.x-g.x)*g.dx+(a.z-g.z)*g.dz)<.8)steer(a,o,g.x-g.nx*2,g.z-g.nz*2);else{const p=S.C.way(key,a.x,a.z);steer(a,o,p.x,p.z)}};
let s;
// nothing moves without the stick
s=mk({});for(let n=0;n<600;n++)S.step(s,[{x:0,y:0,A:0}],1/60);ok('stands still without input on the track',me(s).dist===0,me(s).dist);
s=mk({});run(s,s=>s.phase==='station'&&s.i===1);const z=me(s).z;for(let n=0;n<300;n++)S.step(s,[{x:0,y:0,A:0,pL:n%20===0,pR:n%20===10}],1/60);ok('sled push: feet do nothing until you reach the posts yourself',s.q.done===0||s.q.on,`on ${s.q.on}`);
s=mk({});run(s,s=>s.i===1&&s.q.len===1);const d0=s.q.done;for(let n=0;n<600;n++)S.step(s,[{x:0,y:0,A:0,pL:n%20===0,pR:n%20===10}],1/60);ok('sled push: no second length until you run round',s.q.done===d0&&!s.q.on);
s=mk({});run(s,s=>s.i===2&&s.phase==='station');for(let n=0;n<600;n++)S.step(s,[{x:0,y:0,A:n%60<30,pA:n%60===0}],1/60);ok('sled pull: nothing happens until you run to the box',s.q.done===0);
// lanes
s=mk({});run(s,s=>s.i===0&&me(s).dist>250,(s,i)=>{i[0].x=(me(s).d>-1.8?-1:me(s).d<-2.1?1:0)*S.C.side;i[0].U=i[0].D=0});ok('slow in the Fast Lane: warning, then +15 s',has(s,'Warning: Fast Lane')&&s.pen>=15&&s.pen%15===0,s.pen);
s=mk({division:'menPro',build:'runner'});run(s,s=>s.i===0&&me(s).dist>250,(s,i)=>{i[0].x=(me(s).d>-1.8?-1:me(s).d<-2.1?1:0)*S.C.side;i[0].D=0;i[0].U=me(s).effort<1.02?1:0});ok('faster than 4:00 in the Fast Lane is fine',s.pen===0&&!has(s,'Fast Lane'),S.fmt(1000/me(s).speed));
// arches
s=mk({});{const C=S.C;run(s,s=>me(s).where==='zone',(s,i)=>{const a=me(s),o=((C.sOut-C.s0)%C.L+C.L)%C.L+(((C.sOut-C.s0)%C.L+C.L)%C.L<20?C.L:0);if(o<S.runLen(0)&&a.dist<o+1)i[0].x=(a.dist>o-9?-1:clampx((.7-a.d)*1.5))*C.side,i[0].y=a.dist>o-.6?0:1;else if(o>=S.runLen(0)){i[0].y=a.dist>o-.6?0:1;i[0].x=(a.dist>o-9?-1:1)*C.side}},9000);ok('entering by OUT costs 2:00',s.pen===120&&has(s,'came in through the OUT'),s.pen+' miss '+me(s).miss)}
s=mk({});run(s,s=>s.i===1&&me(s).where==='track',(s,i)=>{const a=me(s);if(s.i!==1||a.where!=='zone')return;leave(s,a,i[0],S.C.arch.in,'b0')});ok('leaving by IN costs 2:00',s.pen===120&&Math.abs(me(s).dist-Math.max(-3.6,((S.C.sIn-S.C.sOut+S.C.L/2)%S.C.L+S.C.L)%S.C.L-S.C.L/2))<1.5,s.pen+' dist '+me(s).dist.toFixed(1));
// disqualifications
// laps left out: turn in at the first sight of the arch where the run needs more, then start anyway
{const probe=mk({venue:'las-vegas'}),C=S.C,r=C.need.findIndex(n=>n>1);s=probe;run(s,s=>s.i===r&&me(s).where==='track');run(s,s=>me(s).where==='zone',(s,i)=>{const a=me(s),f=C.first[r];if(a.dist<f-9)return;i[0].x=-C.side;i[0].y=a.dist>f-.7?0:.3});ok('in too early: told about the owed lap',me(s).miss===C.need[r]-1&&!me(s).lap&&has(s,'still owe'),'run '+(r+1));
 const st0=JSON.stringify(s);run(s,s=>s.phase==='station',(s,i)=>{const a=me(s),m=S.markOf(s,r,a),d=Math.hypot(a.x-m.x,a.z-m.z);if(d>.6){const p=d<3?m:C.way('m'+r,a.x,a.z);steer(a,i[0],p.x,p.z)}else i[0].pA=1},6000);const N=Math.round(C.laps[r]);ok('starting with a lap missing',N>1?s.pen===[0,0,420,300,180][N]*(C.need[r]-1):!!s.dq,'laps '+N+', pen '+s.pen+s.dq);
 s=JSON.parse(st0);s.bots=[new Bot({seed:3})];s.all=[];run(s,s=>s.phase==='station'||s.dq);ok('or go back out and run the lap: no penalty',s.phase==='station'&&s.pen===0&&!s.dq,s.pen)}
s=mk({});run(s,s=>s.i===2&&s.phase==='station');run(s,s=>s.dq,(s,i)=>{const a=me(s);i[0]={x:0,y:0,A:0};leave(s,a,i[0],S.C.arch.out,'o2')},9000);ok('leaving a station early: warned, then disqualified',has(s,'leaving now is a disq')&&/before finishing/.test(s.dq),s.dq);run(s,s=>s.done);ok('and the race can still be finished, unranked',s.done&&s.results[11].out===true);
// sled pull lines and rope
s=mk({});run(s,s=>s.i===2&&s.q.on);for(let k=0;k<3;k++)run(s,s=>false,(s,i)=>{i[0]={x:0,y:-1,A:0}},150);ok('back white line: warning, then +15 s each',has(s,'Warning: stepped on the back')&&s.pen>=15,s.pen);
s=mk({});run(s,s=>s.i===2&&s.q.on);const p0=s.pen;run(s,s=>false,(s,i)=>{i[0]={x:0,y:1,A:0}},400);ok('front white line: warning, then +15 s each',has(s,'stepped on the front')&&s.pen>p0,s.pen);
const haul=back=>{const s=mk({});run(s,s=>s.i===2&&s.q.on&&s.q.len===0);const c=s.q.cyc;let n=run(s,s=>s.q.len===1,(s,i)=>{if(!back)i[0].y=0});return n};ok('stepping back makes the haul stronger',haul(true)<haul(false),`${haul(true)} v ${haul(false)} ticks`);
s=mk({});run(s,s=>s.i===2&&s.q.on);run(s,s=>s.i>2||has(s,'Tangled'),(s,i)=>{i[0].pC=0;const q=s.q;if(q.on&&!q.drive&&q.pile>.55&&q.rec<=0&&q.stop<=0){i[0].A=i[0].pA=1;i[0].y=0}else if(q.on&&q.drive){i[0].A=q.m<.88?1:0}});ok('uncleared rope trips you',has(s,'Tangled'));
// damper
const erg=(v,id)=>{const s=mk({damper:{ski:v,row:v}});run(s,s=>s.phase==='station'&&s.i===id);const a=me(s),arm=a.arms,leg=a.legs,b0=a.burn;const n=run(s,s=>s.i>id);return `damper ${v}: ${n} ticks, ${s.sts[id]|0} s, arms -${(arm-a.arms).toFixed(1)}, legs -${(leg-a.legs).toFixed(1)}, burn ${a.burn.toFixed(0)}`};for(const v of [1,3,6,8,10])console.log('     ski '+erg(v,0));
// wall balls
s=mk({format:'doubles',division:'mixed',sex:'m'});run(s,s=>s.i===7&&s.phase==='station'&&s.q.done>=20);const x1=S.worker(s);S.step(s,s.team.map((a,k)=>k===s.me?{x:0,y:0,A:0,pS:1}:null),1/60);run(s,s=>s.i===8,(s,i,n)=>{if(n%900===0)i[s.me].pS=1});ok('mixed doubles: hits split by target, 100 in all',s.hits.f>0&&s.hits.m>0&&s.hits.f+s.hits.m===100,`women ${s.hits.f}, men ${s.hits.m}, swaps ${s.swaps}`);
s=mk({});run(s,s=>s.i===7&&s.phase==='station'&&s.q.done>=5);const h=s.hits.m;run(s,s=>has(s,'below the target'),(s,i)=>{if(s.q.drive)i[0].A=s.q.m<.56?1:0},400);ok('weak throw: no rep, not counted, no time penalty',s.hits.m===h&&s.pen===0,s.hits.m);
run(s,s=>has(s,'over the target'),(s,i)=>{if(s.q.drive)i[0].A=s.q.m<1.38?1:0},400);ok('too hard: no rep',has(s,'over the target'));
// doubles running ahead
s=mk({format:'doubles',division:'men'});run(s,s=>s.i>=4||s.ooc,(s,i)=>{const o=1-s.me;i[o].y=.3;i[s.me].y=1});ok('running ahead: +1:00 each, more than 3 = out of competition',s.pen>=60&&(s.ooc||s.team[s.me].gapN<=3),`pen ${s.pen}, ahead ${s.team[s.me].gapN}, ooc ${s.ooc}`);
// bells
s=mk({});run(s,s=>s.i===5&&s.q.ret);run(s,s=>s.i===6,(s,i)=>{i[0].pA=Math.abs(s.q.b)>.5?1:0;i[0].x=1},400);ok('bells not upright: +30 s',s.pen===30,s.pen);
for(const pk of [[3,7],[0,1],[6,7],[1],[],[2,2],[9,-1]]){const s=mk({format:'relay',division:'mixed',sex:'f',picks:pk,K:14}),seen=[];let tags=0,act=s.act;const who=[];run(s,s=>s.done,(s)=>{if(s.phase==='station'&&who[s.i]===undefined)who[s.i]=s.act;if(s.act!==act){tags++;act=s.act}});const want=s.legs.slice(1).filter((x,i)=>x!==s.legs[i]).length;ok(`relay picks ${JSON.stringify(pk)}: mine are ${S.legsOf(s,s.me).map(x=>x+1)}`,s.done&&s.pen===0&&!s.dq&&S.isLegs(s.legs)&&who.join()===s.legs.join()&&tags===want&&(pk.length<2||pk[0]===pk[1]||pk[0]>7||pk.every(x=>s.legs[x]===s.me)),`legs ${s.legs.join('')} ${S.fmt(s.clock)} tags ${tags}`)}
{const s=mk({format:'relay',division:'men',picks:[3,7],K:14});run(s,s=>s.act===s.me&&s.i===4&&s.phase==='run');const a=me(s);run(s,s=>s.act!==s.me,(s,i)=>{leave(s,a,i[s.me],S.C.arch.out,'o3')},900);ok('relay: nobody leaves without the high five',a.where==='zone'&&(s.act===s.me||has(s,'igh five')||s.all.some(x=>/tag|five/i.test(x))),'act '+s.act+' me '+s.me+' '+a.where+' | '+s.all.slice(-3).join(' / '))}
for(const f in S.FORMATS)for(const d in S.FORMATS[f].divs){const s=mk({format:f,division:d,K:f==='solo'?8:14});run(s,s=>s.done,(s,i,n)=>{if(f==='doubles'&&n%500===0)i[s.me].pS=1});ok(`${f} ${d} finishes clean`,s.done&&s.runs.length===8&&s.sts.length===8&&s.pen===0&&!s.dq,S.fmt(s.clock)+' place '+s.place)}
console.log(bad?bad+' FAILED':'all passed');
