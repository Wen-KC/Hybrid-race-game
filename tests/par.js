const {GAME}=require('./lib.js');
// the best paced race at each level, one division. node par.js <format> <division> <levels> <seeds>
const G=GAME;require(G+'/sim.js');const Bot=require(G+'/ai.js'),S=Sim;const [,,format,division,levels='5,6,7,8,9,10',seeds='3']=process.argv,D=S.FORMATS[format].divs[division],out=[];
const smart=(b,m)=>(s,a)=>a.run>=8?1.2:s.phase==='station'?(s.i===7?.85:s.i===1?.9:.95)*b/.95:a.burn>m?b-.12:a.run>=7?b+.08:b;
for(const l of levels.split(',').map(Number)){let best=1e9,bn='';for(const b of (format==='solo'?[.96,1]:[1,1.05])){let t=0;for(let k=0;k<+seeds;k++){const lv={s:l,a:l,e:l,v:l},s=S.create({seed:21+k*7,K:8,format,division,sex:D.sex[0],lv,venue:['birmingham','hong-kong','atlanta'][k%3]}),P=new Bot({seed:7+k*31,err:.05,water:.45}),B=s.team.map((a,n)=>new Bot({seed:40+n*7,err:.07,run:format==='relay'?.98:.93,work:format==='relay'?1:.96,wall:.96})),pl=smart(b,45);let i=0;
 while(!s.done&&i++<200000){P.o.set=pl(s,s.team[s.me]);const inp=s.team.map((a,i)=>{if(i!==s.me)return B[i].input(s,i,1/60);const o=Bot.thumbs(s,a,P.input(s,i,1/60));o.pS=P.relief(s,1/60);return o});S.step(s,inp,1/60);s.ev.length=0;s.enter=null}t+=s.t/seeds}
 if(t<best){best=t;bn=b}}out.push([l,best])}
const base=D.median*D.top;console.log(`${format} ${division}`.padEnd(18),out.map(([l,t])=>`L${l} ${S.fmt(t)} ${(t/base).toFixed(3)}`).join('  '));
