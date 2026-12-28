const {GAME}=require('./lib.js');
// what a chosen effort does in a simulated race. node effort.js <format> <division> <event> <K> <level> <venue seeds>
require(GAME+'/sim.js');const Bot=require(GAME+'/ai.js'),S=Sim,R=require(GAME+'/rank.js');
const [,,format='solo',division='men',ev='city',K='8',lv='3',seeds='3',only='']=process.argv,l=+lv;
const C=e=>()=>e,plans={};for(const e of (process.env.E||'.75,.85,.9,.95,1,1.05,1.15').split(',').map(Number))plans['steady '+e]=C(e);
// a sensible person: a base effort, easier when the burn climbs, everything on the last run
for(const [b,m] of [[.85,60],[.9,60],[.95,60],[1,60],[1.05,60],[.95,75],[1.05,75]])plans[`judged ${b}/${m}`]=(s,a)=>a.run>=8?1.2:a.run>=7&&s.phase!=='station'?Math.max(b,1):a.burn>m?b-.2:b;
plans['steady but clever']=(s,a)=>a.run>=8?1.2:s.phase==='station'?(s.i===7?.8:s.i===1?.85:s.i===5?1:.9):a.run===7?1.05:.95;plans['fast start, then hang on']=(s,a)=>a.run<2?1.15:.85;plans['saves it, then pushes']=(s,a)=>a.run<4?.8:1;
const seg=(r,h,e,w,l)=>(s,a)=>a.run>=8?1.2:s.phase==='station'?(s.i===7?w:[0,4].includes(s.i)?e:h):a.run===7?l:r;
for(const [n,v] of Object.entries({'runs 1, stations .9':[1,.9,.9,.9,1],'runs .9, stations 1':[.9,1,1,1,.9],'runs .95, ergs .85, wall 1.1':[.95,.95,.85,1.1,.95],'runs .92, ergs 1, last run 1.05':[.92,.95,1,1,1.05],'runs 1, hard .9, ergs .8, wall 1.1':[1,.9,.8,1.1,1.05],'runs .95, hard .85, wall 1.2':[.95,.85,.9,1.2,1.05],'runs .9, hard 1.05, ergs .85':[.9,1.05,.85,1.05,1]}))plans['mix '+n]=seg(...v);
const env=JSON.parse(process.env.P||'{}');
for(const n in plans){if(only&&!n.includes(only))continue;const out=[];for(let k=0;k<+seeds;k++){const s=S.create(Object.assign({seed:21+k*7,K:+K,format,build:'hybrid',sex:'m',lv:{s:l,a:l,e:l,v:l}},R.setup(ev,['birmingham','hong-kong','atlanta','london-excel'][k%4],format,division,S.FORMATS)));
 const P=new Bot(Object.assign({seed:7+k*31,err:.06,water:.45},env)),B=s.team.map((a,n)=>new Bot({seed:40+n*7,err:.07,run:format==='relay'?.98:.93,work:format==='relay'?1:.96,wall:.96}));let i=0;
 while(!s.done&&i++<200000){P.o.set=plans[n](s,s.team[s.me]);const inp=s.team.map((a,i)=>{if(i!==s.me)return B[i].input(s,i,1/60);const o=Bot.thumbs(s,a,P.input(s,i,1/60));o.pS=P.relief(s,1/60);return o});S.step(s,inp,1/60);s.ev.length=0;s.enter=null}
 out.push([s.clock,s.place,s.team[s.me].reds,s.pen,s.done])}
 const m=j=>out.reduce((a,x)=>a+x[j],0)/out.length;console.log(`${format} ${division} ${ev} K${K} lv${lv} ${n.padEnd(26)} ${S.fmt(m(0))}  places ${out.map(x=>x[1]).join(' ').padEnd(9)} reds ${out.map(x=>x[2]).join(' ')} pen ${out.map(x=>x[3]).join(' ')}${out.every(x=>x[4])?'':' STUCK'}`)}
