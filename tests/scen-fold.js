// Fold, unfold, turn and resize in the middle of a race; half folded postures; the clock, the controls and the rep under way.
module.exports=async({p,ctx})=>{
 const cdp=await ctx.newCDPSession(p);const pic=async n=>{await p.evaluate(()=>paint());const r=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82});require('fs').writeFileSync('/tmp/u-fo'+n+'.jpg',Buffer.from(r.data,'base64'))};const shape=async(w,h,o={})=>{await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true,screenWidth:w,screenHeight:h,...(o.f?{displayFeature:{orientation:o.f,offset:Math.floor((o.f==='horizontal'?h:w)/2),maskLength:0}}:{}),...(o.f?{devicePosture:{type:'folded'}}:{devicePosture:{type:'continuous'}})});await p.waitForTimeout(120)};
 await p.evaluate(()=>{const d0=window.drive;window.drive=f=>d0(s=>f(Game.s,Game.s.team[Game.s.me]))});
 await p.evaluate(()=>{Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();window.st=()=>{const s=Game.s,v=document.getElementById('view');return {mode:Game.mode,cls:document.documentElement.className,win:[innerWidth,innerHeight],cv:[v.width,v.height],css:[v.clientWidth,v.clientHeight],clock:+s.clock.toFixed(2),pose:+Game.pose.toFixed(2),held:Object.values(Game.held).some(Boolean),stick:[Game.stick.x,Game.stick.y]}};window.go=n=>{for(let i=0;i<n;i++)Game.frame(1/60)}});
 const say=async n=>console.log(n,JSON.stringify(await p.evaluate(()=>{Game.look();return st()})));
 await p.evaluate(()=>{drive((s,a)=>a.run===0&&a.dist>150)});await say('start');
 await p.evaluate(()=>{Game.stick.y=1;Game.stick.id=5;Game.press('U')});
 await shape(690,760);await say('unfold');const c0=await p.evaluate(()=>Game.s.clock);await p.evaluate(()=>go(60));await say('1 s later');console.log('clock held',await p.evaluate(c=>Game.s.clock-c,c0));await p.evaluate(()=>go(60));await say('2 s later');await p.evaluate(()=>paint());await pic('open');
 await shape(690,700);await say('small change, address bar');console.log('no wait:',await p.evaluate(()=>Game.pose));
 await shape(760,690);await say('turn');await p.evaluate(()=>go(35));await p.evaluate(()=>{Game.stick.y=1;Game.stick.id=9;go(2)});await say('hands back early');await p.evaluate(()=>{Game.stick.y=0;Game.stick.id=null});
 await p.evaluate(()=>{drive((s,a)=>s.phase==='station'&&s.i===0&&s.q.done>200)});
 await shape(690,760,{f:'horizontal'});await say('half folded');await p.evaluate(()=>{go(140);paint()});await pic('half');
 await shape(690,760,{f:'vertical'});await say('book');await p.evaluate(()=>{go(140);paint()});await pic('book');await p.evaluate(()=>document.getElementById('hold').click());await pic('bookp');await p.evaluate(()=>{document.getElementById('resume').click();Game.press('A');go(3)});await p.evaluate(()=>{Game.lift('A');document.getElementById('hold').click()});await p.evaluate(()=>document.getElementById('resume').click());
 await shape(412,780,{f:'horizontal'});await say('flip half');await p.evaluate(()=>{go(140);paint()});await pic('flip');
 await p.evaluate(()=>{drive((s,a)=>s.phase==='station'&&s.i===2&&s.q.on&&!s.q.turn&&s.q.done>5);paint()});await pic('flipr');await p.evaluate(()=>document.getElementById('hold').click());await pic('flipp');await p.evaluate(()=>document.getElementById('resume').click());
 await shape(829,600,{f:'horizontal'});await say('wide half');await p.evaluate(()=>{go(140);paint()});await pic('widehalf');
 await shape(690,760);await p.evaluate(()=>go(140));
 // a squat under way when the phone is folded
 console.log(JSON.stringify(await p.evaluate(()=>{drive((s,a)=>s.phase==='station'&&s.i===7&&s.q.done>20&&!s.q.drive&&s.q.rec<=0);const q=Game.s.q;Game.press('A');go(12);return {drive:q.drive,m:q.m,nr:q.nr,ub:Game.s.ub}})));
 await shape(344,740);await say('fold in a squat');console.log(JSON.stringify(await p.evaluate(()=>{const s=Game.s,q=s.q,c=s.clock;go(100);const held=s.clock-c;go(20);const o={heldFor:held,drive:q.drive,nr:q.nr,ub:s.ub,ev:document.getElementById('toast').innerText};Game.press('A');go(12);document.getElementById('hold').click();o.paused=Game.mode;document.getElementById('resume').click();go(30);o.nr2=q.nr;o.ub2=s.ub;return o})));await p.evaluate(()=>paint());await pic('wall');
 // simulated: nothing waits
 console.log(JSON.stringify(await p.evaluate(()=>{Game.setAuto(true);go(10);return Game.s.clock})));await shape(760,690);await say('turn, simulated');console.log(JSON.stringify(await p.evaluate(()=>{const c=Game.s.clock;go(30);return {moved:Game.s.clock-c}})));
};
