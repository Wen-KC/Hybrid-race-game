const {GAME}=require('./lib.js');
// Finish times by fitness level and effort plan. node times.js <format> <division> <levels> <seeds> [build] [event]  env ERR (bot error)
const G=GAME;require(G+'/sim.js');const Bot=require(G+'/ai.js'),S=Sim,R=require(G+'/rank.js');
const [,,format='solo',division='men',levels='3,5,7,9,10',seeds='2',build='hybrid',ev='city']=process.argv,F=S.FORMATS;
const smart=(b,m)=>(s,a)=>a.run>=8?1.2:s.phase==='station'?(s.i===7?.85:s.i===1?.9:.95)*b/.95:a.burn>m?b-.12:a.run>=7?b+.08:b;
const plans={'too easy .75':()=>.75,'even .93':()=>.93,'judged .93':smart(.93,45),'judged .97':smart(.97,45),'judged 1.0':smart(1,45),'judged 1.04':smart(1.04,50),'too hard 1.1':()=>1.1,...(process.env.X?{}:{})};
const only=process.env.ONLY;
for(const l of levels.split(',')){const row=[];for(const n in plans){if(only&&!only.split(',').some(o=>n.includes(o)))continue;let sp=Array(8).fill(0),t=0,rd=0,run=0,st=0,zone=0,pl=[],bestAi=0,pen=0;for(let k=0;k<+seeds;k++){const lv={s:+l,a:+l,e:+l,v:+l},s=S.create(Object.assign({seed:21+k*7,K:8,format,build,sex:F[format].divs[division].sex[0],lv},R.setup(ev,['birmingham','hong-kong','atlanta'][k%3],format,division,F))),P=new Bot({seed:7+k*31,err:+(process.env.ERR||.05),water:.45}),B=s.team.map((a,n)=>new Bot({seed:40+n*7,err:.07,run:format==='relay'?.98:.93,work:format==='relay'?1:.96,wall:.96}));let i=0;
 while(!s.done&&i++<200000){P.o.set=plans[n](s,s.team[s.me]);const inp=s.team.map((a,i)=>{if(i!==s.me)return B[i].input(s,i,1/60);const o=Bot.thumbs(s,a,P.input(s,i,1/60));o.pS=P.relief(s,1/60);return o});S.step(s,inp,1/60);s.ev.length=0;s.enter=null}
 t+=s.clock/seeds;rd+=s.team[s.me].reds/seeds;pen+=s.pen/seeds;run+=s.runs.reduce((a,b)=>a+b,0)/seeds;st+=s.sts.reduce((a,b)=>a+b,0)/seeds;zone+=s.zoneT/seeds;s.sts.forEach((x,i)=>sp[i]+=x/seeds);pl.push(s.place);bestAi+=Math.min(...s.ai.map(a=>a.total))/seeds}
 row.push([t,`  L${l} ${n.padEnd(14)} ${S.fmt(t)}  runs ${S.fmt(run)} stations ${S.fmt(st)} zone ${S.fmt(zone)} pen ${pen|0} place ${pl.join('/')} reds ${rd.toFixed(1)}  best rival ${S.fmt(bestAi)}${process.env.SP?'\n      '+sp.map(x=>S.fmt(x)).join(' '):''}`])}
 console.log(`${format} ${division} ${build}`);for(const r of row)console.log(r[1])}
