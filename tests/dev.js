// Every screen on many devices: takes pictures and checks that nothing touches, hangs over the edge or is too small to press. node dev.js <device,device,...> [states] ; env NOPIC=1
const {chromium,GAME}=require('./lib.js');const http=require('http'),fs=require('fs');
const D={se:[320,568,1],phone:[360,640,1],iphone:[393,660,1],android:[412,780,1],tall:[412,915,1],land:[844,390,1],landS:[667,331,1],landXS:[568,270,1],foldOut:[344,740,1],foldIn:[690,760,1],foldInL:[829,600,1],pixIn:[841,690,1],pixInP:[701,790,1],flipCov:[360,380,1],tabP:[768,950,1],tabL:[1024,700,1],duoOut:[387,560,1],duoIn:[790,560,1],duoInP:[560,790,1],flipXS:[360,310,1],tabS:[600,900,1],tabSL:[960,540,1],ipadP:[1024,1290,1],ipadL:[1366,950,1],lap:[1366,650,0],lapS:[1280,585,0],lapL:[1536,730,0],desk:[1920,950,0],wide:[2560,1000,0],winS:[900,500,0],winN:[500,700,0],winXS:[640,420,0]};
const want=process.argv[2]==='all'?Object.keys(D):process.argv[2].split(','),states=(process.argv[3]||'menu,track,zone,ski,push,pull,carry,wall,sim,pause,card').split(',');
http.createServer((q,r)=>{const u=q.url.split('?')[0];fs.readFile(GAME+(u==='/'?'/index.html':u),(e,d)=>{r.writeHead(e?404:200,{'content-type':u.endsWith('js')?'text/javascript':'text/html'});r.end(d)})}).listen(0,async function(){
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const d of want){const [W,H,T]=D[d];const ctx=await b.newContext({viewport:{width:W,height:H},hasTouch:!!T,isMobile:!!T,deviceScaleFactor:1});const p=await ctx.newPage();p.on('pageerror',e=>console.log(d,'ERR',e.message));await p.route(/fonts\.g/,r=>r.abort());await p.addInitScript(()=>{window.HOLD_LOOP=1});
  await p.goto('http://localhost:'+this.address().port+'/');await p.waitForFunction(()=>window.Game,null,{timeout:60000});
  await p.evaluate(()=>{const d=World.draw;window.REAL=d;World.draw=()=>{};window.PB=new Bot({seed:3,err:.05});
   window.drive=f=>{let k=0;const G=Game;while(k++<200000&&!f(G.s,G.s.team[G.s.me])){if(G.mode==='done')break;if(!document.getElementById('card').hidden)G.shut();const s=G.s;if(G.mode==='race'){const i=Bot.thumbs(s,s.team[s.me],PB.input(s,s.me,1/60)),h=G.held;G.stick.x=i.x;G.stick.y=i.y;h.A=i.A;h.U=i.U;h.D=i.D;for(const [a,b] of [['pA','A'],['pL','L'],['pR','R'],['pC','C']])if(i[a])G.edge[b]=1}G.frame(1/60)}G.stick.x=G.stick.y=0};
   window.paint=()=>{World.draw=(w,s,dt,ui)=>REAL(w,s,.05,ui);const c=Game.w,rr=c.r.render;c.r.render=()=>{};for(let i=0;i<5;i++){c.camInit=false;Game.frame(1e-4)}c.r.render=rr.bind(c.r);c.camInit=false;Game.frame(1e-4);c.r.getContext().finish();World.draw=()=>{}};
   window.audit=()=>{const out=[],W=innerWidth,H=innerHeight,vis=e=>e&&e.checkVisibility({visibilityProperty:true})&&e.getBoundingClientRect().width>0,box=e=>e.getBoundingClientRect(),nm=e=>e.id||e.dataset.k||e.className||e.tagName,top=[...document.querySelectorAll('.veil')].filter(vis).pop();
    if(top){if(document.documentElement.scrollWidth>W+1||top.scrollWidth>top.clientWidth+1)out.push('sideways scroll '+top.id+' '+top.scrollWidth+'>'+top.clientWidth);for(const e of top.querySelectorAll('button,select,input:not([type=radio]),.opts span')){if(!vis(e))continue;const r=box(e);if(r.left<-1||r.right>W+1)out.push('over the side: '+nm(e));if(r.height<36)out.push('low: '+nm(e)+' '+r.height.toFixed(0));if(e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON')out.push('text cut: '+nm(e)+' "'+e.textContent.slice(0,20)+'"')}return out}
    const parts=['head','body','mini','mate','panel','stick','kZ','kX','kE','kM','kS','kC','kL','kR','rope','kA'].map(i=>document.getElementById(i)).filter(vis).concat([...document.querySelectorAll('.turn')].filter(vis));
    for(const e of parts){const r=box(e);if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)out.push('off screen: '+nm(e)+' '+[r.left,r.top,r.right,r.bottom].map(v=>v|0));if(e.tagName==='BUTTON'&&(r.height<40||r.width<44))out.push('small: '+nm(e)+' '+(r.width|0)+'x'+(r.height|0));if(e.scrollWidth>e.clientWidth+3)out.push('text cut: '+nm(e))}
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){const a=box(parts[i]),c=box(parts[j]);const x=Math.min(a.right,c.right)-Math.max(a.left,c.left),y=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);if(x>2&&y>2)out.push('touching: '+nm(parts[i])+' + '+nm(parts[j])+' '+(x|0)+'x'+(y|0))}
    let area=0;const m=new Uint8Array(400);for(const e of parts){const r=box(e);for(let i=0;i<400;i++){const x=(i%20+.5)/20*W,y=((i/20|0)+.5)/20*H;if(x>r.left&&x<r.right&&y>r.top&&y<r.bottom)m[i]=1}}area=m.reduce((a,b)=>a+b,0)/4;let mid=0;for(let i=0;i<400;i++){const x=i%20,y=i/20|0;if(x>=6&&x<14&&y>=5&&y<14)mid+=m[i]}if(area>52)out.push('covers '+area.toFixed(0)+'% of the picture');if(mid>14)out.push('covers the middle '+(mid/72*100).toFixed(0)+'%');return out}});
  const start=()=>p.evaluate(()=>{Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut()});let on=false;
  for(const st of states){
   if(['menu','camp','end'].includes(st)===false&&!on){await start();on=true}
   if(st==='camp')await p.evaluate(()=>document.getElementById('toCamp').click());
   if(st==='track')await p.evaluate(()=>drive((s,a)=>a.run===0&&a.dist>150));
   if(st==='zone')await p.evaluate(()=>drive((s,a)=>a.where==='zone'&&a.lap&&s.i===0&&a.speed>1.5));
   if(st==='ski')await p.evaluate(()=>drive((s,a)=>s.phase==='station'&&s.i===0&&s.q.done>200));
   if(st==='push')await p.evaluate(()=>drive((s,a)=>s.phase==='station'&&s.i===1&&s.q.on&&s.q.done>5));
   if(st==='pull')await p.evaluate(()=>drive((s,a)=>s.phase==='station'&&s.i===2&&s.q.on&&!s.q.turn&&s.q.done>5));
   if(st==='carry')await p.evaluate(()=>drive((s,a)=>s.phase==='station'&&s.i===5&&s.q.done>50));
   if(st==='wall')await p.evaluate(()=>drive((s,a)=>s.phase==='station'&&s.i===7&&s.q.done>20));
   if(st==='sim')await p.evaluate(()=>{Game.setAuto(true);for(let i=0;i<20;i++)Game.frame(1/60)});
   if(st==='pause')await p.evaluate(()=>{Game.setAuto(false);document.getElementById('hold').click()});
   if(st==='card')await p.evaluate(()=>{document.getElementById('pCard').click()});
   if(st==='end')await p.evaluate(()=>{Game.start({venue:'birmingham',format:'solo',division:'men',K:14,event:'city'});Game.setAuto(true);let n=0;while(Game.mode!=='done'&&n++<200000)Game.frame(1/30);const b=document.getElementById('after');b.click()});
   if(!process.env.NOPIC){await p.evaluate(()=>{if(['race','pause','menu','count'].includes(Game.mode))paint()});await p.screenshot({path:`/tmp/d-${d}-${st}.jpg`,type:'jpeg',quality:80})}
   const a=await p.evaluate(()=>audit());if(a.length)console.log(d.padEnd(8),st.padEnd(6),a.join('; '))}
  await ctx.close()}
 console.log('checked',want.join(' '));await b.close();process.exit()});
