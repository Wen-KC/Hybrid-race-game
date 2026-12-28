// drives the real page: node ui.js <scenario> <W> <H> <tag>
const {chromium,GAME}=require('./lib.js');const http=require('http'),fs=require('fs');
const [,,scen,W,H,tag]=process.argv;
http.createServer((q,r)=>{const u=q.url.split('?')[0];fs.readFile(GAME+(u==='/'?'/index.html':u),(e,d)=>{r.writeHead(e?404:200,{'content-type':u.endsWith('js')?'text/javascript':'text/html'});r.end(d)})}).listen(0,async function(){
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const ctx=await b.newContext({viewport:{width:+W,height:+H},hasTouch:+W<1000,isMobile:+W<1000,deviceScaleFactor:1});const p=await ctx.newPage();
p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>{const t=m.text();if(['error','warning'].includes(m.type())&&!/GL Driver|deprecated|404|ERR_/.test(t))console.log(t.slice(0,900))});
await p.route(/fonts\.g/,r=>r.abort());await p.addInitScript(()=>{window.HOLD_LOOP=1});
await p.goto('http://localhost:'+this.address().port+'/');await p.waitForFunction(()=>window.Game,null,{timeout:40000});
await p.evaluate(()=>{window.B={};const d=World.draw;window.REAL=d;World.draw=()=>{};window.drive=(f,max)=>{let k=0;const G=Game;while(k++<(max||200000)&&!f(G.s)){if(!document.getElementById('card').hidden)G.shut();const s=G.s;if(G.mode==='done'||G.mode==='menu')break;const bot=(B[s.me]||(B[s.me]=new Bot({seed:9})));if(G.mode==='race'){const i=bot.input(s,s.me,1/60),h=G.held;G.stick.x=i.x;G.stick.y=i.y;h.A=i.A;h.U=i.U;h.D=i.D;for(const [a,b] of [['pA','A'],['pL','L'],['pR','R'],['pC','C'],['pS','S']])if(i[a])G.edge[b]=1;}G.frame(1/60);}return k};
 window.paint=()=>{World.draw=(w,s,dt,ui)=>REAL(w,s,.05,ui);const c=Game.w;const rr=c.r.render;c.r.render=()=>{};for(let i=0;i<8;i++){c.camInit=false;Game.frame(1/1e4)}c.r.render=rr.bind(c.r);if(Game.mode!=='done')c.camInit=false;Game.frame(1/1e4);c.r.getContext().finish();World.draw=()=>{};}});
const pic=async n=>{await p.evaluate(()=>paint());await p.screenshot({path:'/tmp/u-'+(tag||'')+n+'.jpg',type:'jpeg',quality:82})};
await require(scen.endsWith('.js')?require('path').resolve(scen):__dirname+'/scen-'+scen+'.js')({p,pic,ctx,b});await b.close();process.exit()});
