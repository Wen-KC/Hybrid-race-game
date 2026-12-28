module.exports=async({p,pic,ctx})=>{
 const c=await ctx.newCDPSession(p);const T=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
 await p.evaluate(()=>{window.HOLD_LOOP=0;World.draw=REAL});await p.tap('#start');await p.waitForTimeout(400);console.log('after start',await p.evaluate(()=>Game.mode));
 console.log('no window open',await p.evaluate(()=>document.getElementById('card').hidden));await p.waitForFunction(()=>Game.mode==='race',null,{timeout:30000});
 const r=await p.evaluate(()=>{const b=document.getElementById('stick').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});const d=()=>p.evaluate(()=>[Game.s.team[0].dist.toFixed(1),Game.s.team[0].d.toFixed(2),Game.stick.x.toFixed(2),Game.stick.y.toFixed(2),Game.s.team[0].effort.toFixed(2)]);
 console.log('before',await d());await T('touchStart',[{x:r[0],y:r[1]}]);await T('touchMove',[{x:r[0],y:r[1]-46}]);await p.waitForTimeout(2500);console.log('stick up',await d());
 await T('touchMove',[{x:r[0]-34,y:r[1]-34}]);await p.waitForTimeout(700);console.log('up left',await d());
 const plus=await p.evaluate(()=>{const b=document.querySelector('[data-k=U]').getBoundingClientRect();return [b.x+20,b.y+20]});await T('touchStart',[{x:r[0]-34,y:r[1]-34,id:0},{x:plus[0],y:plus[1],id:1}]);await p.waitForTimeout(900);console.log('plus held while steering',await d());
 await T('touchEnd',[]);await p.waitForTimeout(1500);console.log('let go',await d(),await p.evaluate(()=>Game.s.team[0].speed.toFixed(2)));
 await p.tap('#hold');await p.waitForTimeout(300);console.log('paused',await p.evaluate(()=>Game.mode));await p.tap('#resume');await p.waitForTimeout(300);console.log('resumed',await p.evaluate(()=>Game.mode));
 await p.screenshot({path:'/tmp/u-touch.jpg',type:'jpeg'});
};
